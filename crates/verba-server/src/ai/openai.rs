//! OpenAI-compatible provider.
//!
//! The Corrector asks for a whole-text rewrite (temperature 0), diffs it, then
//! asks for explanations.

use async_trait::async_trait;
use serde_json::{json, Value};
use verba_schema::HunkExplanation;

use super::prompt::{
    build_explain_detail_user, build_explain_user, build_system_prompt, explain_detail_system,
    explain_system,
};
use super::{
    kind_from_str, AiProvider, DetailedExplanation, ExplainContext, ExplainDetailContext,
    RewriteContext,
};

pub struct OpenAiProvider {
    client: reqwest::Client,
    base: String,
    key: String,
    model: String,
}

impl OpenAiProvider {
    pub fn new(base: String, key: String, model: String) -> Self {
        Self {
            client: reqwest::Client::new(),
            base,
            key,
            model,
        }
    }

    fn endpoint(&self, path: &str) -> String {
        format!("{}/{}", self.base.trim_end_matches('/'), path)
    }

    /// List the models the user's key can access.
    pub async fn list_models(&self) -> Result<Vec<String>, String> {
        let resp = self
            .client
            .get(self.endpoint("models"))
            .bearer_auth(&self.key)
            .send()
            .await
            .map_err(|e| e.to_string())?;
        if !resp.status().is_success() {
            return Err(format!("provider returned {}", resp.status()));
        }
        let value: Value = resp.json().await.map_err(|e| e.to_string())?;
        let mut names: Vec<String> = value
            .get("data")
            .and_then(Value::as_array)
            .map(|items| {
                items
                    .iter()
                    .filter_map(|m| m.get("id").and_then(Value::as_str).map(str::to_string))
                    .collect()
            })
            .unwrap_or_default();
        names.sort();
        Ok(names)
    }

    /// One non-streaming chat completion returning the assistant's text.
    async fn chat(&self, system: String, user: String) -> Result<String, String> {
        let max_tokens = if self.model.to_lowercase().contains("qwen") {
            // Groq's Qwen tier has a 1,000 output-token-per-minute ceiling and
            // rejects a request whose max_tokens would exceed it.
            800
        } else {
            // Reasoning models (e.g. gpt-oss-20b) can spend the whole default
            // completion budget on hidden reasoning and return empty content.
            4096
        };
        let mut body = json!({
            "model": self.model,
            "temperature": 0,
            "max_tokens": max_tokens,
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": user}
            ]
        });
        // gpt-oss models reason heavily by default and can exhaust the budget
        // before emitting content. Low effort keeps them usable for rewriting.
        if self.model.to_lowercase().contains("gpt-oss") {
            body["reasoning_effort"] = json!("low");
        }
        if self.base.to_lowercase().contains("groq") {
            // Groq supports a deterministic seed; keep repeated checks stable.
            body["seed"] = json!(0);
        }
        let mut retries = 0u32;
        loop {
            let resp = self
                .client
                .post(self.endpoint("chat/completions"))
                .bearer_auth(&self.key)
                .json(&body)
                .send()
                .await
                .map_err(|e| e.to_string())?;

            if resp.status() == reqwest::StatusCode::TOO_MANY_REQUESTS && retries < 2 {
                let retry_after = resp
                    .headers()
                    .get("retry-after")
                    .and_then(|value| value.to_str().ok())
                    .and_then(|value| value.trim().parse::<u64>().ok());
                let delay = retry_after.unwrap_or(1u64 << retries).min(30);
                retries += 1;
                tokio::time::sleep(std::time::Duration::from_secs(delay)).await;
                continue;
            }

            if !resp.status().is_success() {
                let status = resp.status();
                let text = resp.text().await.unwrap_or_default();
                let short: String = text.chars().take(300).collect();
                return Err(format!("provider error {status}: {short}"));
            }

            let value: Value = resp.json().await.map_err(|e| e.to_string())?;
            let content = value
                .pointer("/choices/0/message/content")
                .and_then(Value::as_str)
                .ok_or_else(|| "no content in response".to_string())?
                .to_string();
            if content.trim().is_empty() {
                let finish = value
                    .pointer("/choices/0/finish_reason")
                    .and_then(Value::as_str)
                    .unwrap_or("unknown");
                eprintln!(
                    "verba: model returned empty content (finish_reason={finish})"
                );
            }
            return Ok(content);
        }
    }
}

#[async_trait]
impl AiProvider for OpenAiProvider {
    async fn rewrite(&self, ctx: &RewriteContext) -> Result<String, String> {
        let system = build_system_prompt(
            ctx.mode,
            &ctx.options,
            ctx.language,
            ctx.retry_hint.as_deref(),
        );
        self.chat(system, ctx.text.clone()).await
    }

    async fn explain_hunks(&self, ctx: &ExplainContext) -> Result<Vec<HunkExplanation>, String> {
        let user = build_explain_user(&ctx.paragraph, &ctx.hunks);
        let raw = self.chat(explain_system(ctx.language), user).await?;
        let out = parse_explanations(&raw);
        if out.is_empty() && !raw.trim().is_empty() {
            eprintln!("verba: could not parse explanations");
        }
        Ok(out)
    }

    async fn explain_detail(
        &self,
        ctx: &ExplainDetailContext,
    ) -> Result<DetailedExplanation, String> {
        let user = build_explain_detail_user(ctx);
        let raw = self
            .chat(explain_detail_system(ctx.ui_language), user)
            .await?;
        parse_detailed_explanation(&raw)
    }
}

fn detail_from_value(value: &Value) -> Option<DetailedExplanation> {
    let rule = value.get("rule").and_then(Value::as_str)?.trim();
    let why = value.get("why").and_then(Value::as_str)?.trim();
    if rule.is_empty() || why.is_empty() {
        return None;
    }
    Some(DetailedExplanation {
        rule: rule.to_string(),
        why: why.to_string(),
    })
}

/// Parse one `{"rule": "...", "why": "..."}` object from a model response,
/// tolerating JSON arrays, code fences or surrounding prose.
fn parse_detailed_explanation(raw: &str) -> Result<DetailedExplanation, String> {
    for value in json_values(raw) {
        match value {
            Value::Array(items) => {
                for item in &items {
                    if let Some(detail) = detail_from_value(item) {
                        return Ok(detail);
                    }
                }
            }
            Value::Object(_) => {
                if let Some(detail) = detail_from_value(&value) {
                    return Ok(detail);
                }
            }
            _ => {}
        }
    }
    Err("could not parse detailed explanation".into())
}

/// Parse explanation objects from a model response. The model normally emits
/// NDJSON, but some models concatenate objects without a newline, wrap them in
/// a JSON array, or put them in a Markdown code fence. Scan for balanced JSON
/// values instead of relying on line breaks.
fn parse_explanations(raw: &str) -> Vec<HunkExplanation> {
    let mut out = Vec::new();
    for value in json_values(raw) {
        match value {
            Value::Array(items) => {
                for item in items {
                    push_explanation(&mut out, &item);
                }
            }
            Value::Object(_) => push_explanation(&mut out, &value),
            _ => {}
        }
    }
    out
}

fn push_explanation(out: &mut Vec<HunkExplanation>, value: &Value) {
    let id = value
        .get("id")
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string();
    if id.is_empty() {
        return;
    }
    out.push(HunkExplanation {
        id,
        kind: value
            .get("kind")
            .and_then(Value::as_str)
            .and_then(kind_from_str),
        explanation: value
            .get("explanation")
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_string(),
    });
}

/// Extract every balanced JSON object/array from arbitrary surrounding text.
/// Strings and escapes are respected, so braces inside explanations do not
/// confuse the scanner.
fn json_values(raw: &str) -> Vec<Value> {
    let chars: Vec<char> = raw.chars().collect();
    let mut values = Vec::new();
    let mut i = 0usize;
    while i < chars.len() {
        if chars[i] != '{' && chars[i] != '[' {
            i += 1;
            continue;
        }
        let start = i;
        let mut depth = 0i32;
        let mut in_string = false;
        let mut escaped = false;
        while i < chars.len() {
            let ch = chars[i];
            if in_string {
                if escaped {
                    escaped = false;
                } else if ch == '\\' {
                    escaped = true;
                } else if ch == '"' {
                    in_string = false;
                }
            } else {
                match ch {
                    '"' => in_string = true,
                    '{' | '[' => depth += 1,
                    '}' | ']' => {
                        depth -= 1;
                        if depth == 0 {
                            break;
                        }
                    }
                    _ => {}
                }
            }
            i += 1;
        }
        if depth == 0 && i < chars.len() {
            let candidate: String = chars[start..=i].iter().collect();
            if let Ok(value) = serde_json::from_str::<Value>(&candidate) {
                values.push(value);
            }
        }
        i += 1;
    }
    values
}

#[cfg(test)]
mod tests {
    use super::*;
    use verba_schema::ExplanationKind;

    #[test]
    fn parses_ndjson_explanations() {
        let raw = "{\"id\":\"a\",\"kind\":\"grammar\",\"explanation\":\"one\"}\n{\"id\":\"b\",\"kind\":\"spelling\",\"explanation\":\"two\"}";
        let out = parse_explanations(raw);
        assert_eq!(out.len(), 2);
        assert_eq!(out[0].id, "a");
        assert_eq!(out[0].kind, Some(ExplanationKind::Grammar));
        assert_eq!(out[1].id, "b");
    }

    #[test]
    fn parses_concatenated_objects_without_newlines() {
        let raw = "{\"id\":\"a\",\"kind\":\"grammar\",\"explanation\":\"one\"}{\"id\":\"b\",\"kind\":\"grammar\",\"explanation\":\"two\"}";
        let out = parse_explanations(raw);
        assert_eq!(out.len(), 2);
        assert_eq!(out[0].id, "a");
        assert_eq!(out[1].id, "b");
    }

    #[test]
    fn parses_fenced_arrays_and_malformed_neighbours() {
        let raw = "```json\n[{\"id\":\"a\",\"explanation\":\"one\"},{\"id\":\"b\",\"explanation\":\"two\"}]\n```";
        let out = parse_explanations(raw);
        assert_eq!(out.len(), 2);
        assert_eq!(out[1].id, "b");

        let raw = "{\"id\":}{\"id\":\"good\",\"kind\":\"grammar\",\"explanation\":\"ok\"}";
        let out = parse_explanations(raw);
        assert_eq!(out.len(), 1);
        assert_eq!(out[0].id, "good");
    }

    #[test]
    fn braces_inside_explanation_strings_are_safe() {
        let raw = "{\"id\":\"a\",\"kind\":\"grammar\",\"explanation\":\"Use {braces} and \\\"quotes\\\".\"}";
        let out = parse_explanations(raw);
        assert_eq!(out.len(), 1);
        assert_eq!(out[0].id, "a");
        assert!(out[0].explanation.contains("{braces}"));
    }

    #[test]
    fn parses_detailed_explanation_objects() {
        let raw = "{\"rule\":\"Rule text\",\"why\":\"Why text\"}";
        assert_eq!(
            parse_detailed_explanation(raw),
            Ok(DetailedExplanation {
                rule: "Rule text".into(),
                why: "Why text".into(),
            })
        );
        let fenced = "```json\n{\"rule\":\"  R  \",\"why\":\"  W  \"}\n```";
        assert_eq!(
            parse_detailed_explanation(fenced),
            Ok(DetailedExplanation {
                rule: "R".into(),
                why: "W".into(),
            })
        );
    }

    #[test]
    fn rejects_incomplete_detailed_explanations() {
        assert!(parse_detailed_explanation("{\"rule\":\"only rule\"}").is_err());
        assert!(parse_detailed_explanation("{\"rule\":\"\",\"why\":\"why\"}").is_err());
        assert!(parse_detailed_explanation("not json").is_err());
    }
}
