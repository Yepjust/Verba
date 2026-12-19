//! Original-language lookup for YouTube captions.
//!
//! The IFrame captions tracklist does not mark which track is the video's
//! original language; it is sorted by the viewer's UI language. We ask
//! YouTube's watch page with an unknown UI language so its transcript fallback
//! selects the original-language track, then return that language code.

use std::collections::HashMap;
use std::sync::{Mutex, OnceLock};
use std::time::Duration;

use axum::extract::Query;
use axum::Json;
use serde::Deserialize;
use serde_json::{json, Value};

#[derive(Deserialize)]
pub(crate) struct LanguageQuery {
    id: String,
}

static CACHE: OnceLock<Mutex<HashMap<String, String>>> = OnceLock::new();

fn cache() -> &'static Mutex<HashMap<String, String>> {
    CACHE.get_or_init(|| Mutex::new(HashMap::new()))
}

fn cache_get(id: &str) -> Option<String> {
    cache().lock().ok()?.get(id).cloned()
}

fn cache_put(id: String, language: String) {
    let Ok(mut map) = cache().lock() else {
        return;
    };
    if map.len() >= 128 {
        map.clear();
    }
    map.insert(id, language);
}

fn valid_video_id(value: &str) -> Option<&str> {
    let id = value.trim();
    let valid_chars = id
        .bytes()
        .all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_');
    ((6..=20).contains(&id.len()) && valid_chars).then_some(id)
}

fn valid_language_code(value: &str) -> bool {
    let code = value.trim();
    (2..=20).contains(&code.len())
        && code
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'-')
        && code.as_bytes()[0].is_ascii_alphabetic()
}

fn decimal_hex(byte: u8) -> Option<u8> {
    match byte {
        b'0'..=b'9' => Some(byte - b'0'),
        b'a'..=b'f' => Some(byte - b'a' + 10),
        b'A'..=b'F' => Some(byte - b'A' + 10),
        _ => None,
    }
}

fn percent_decode(input: &str) -> Vec<u8> {
    let bytes = input.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut index = 0;
    while index < bytes.len() {
        if bytes[index] == b'%' && index + 2 < bytes.len() {
            if let (Some(high), Some(low)) =
                (decimal_hex(bytes[index + 1]), decimal_hex(bytes[index + 2]))
            {
                out.push((high << 4) | low);
                index += 3;
                continue;
            }
        }
        out.push(bytes[index]);
        index += 1;
    }
    out
}

fn decode_base64(input: &str) -> Option<Vec<u8>> {
    let mut out = Vec::with_capacity(input.len() * 3 / 4);
    let mut buffer: u32 = 0;
    let mut bits = 0u32;
    for &byte in input.as_bytes() {
        let value = match byte {
            b'A'..=b'Z' => byte - b'A',
            b'a'..=b'z' => byte - b'a' + 26,
            b'0'..=b'9' => byte - b'0' + 52,
            b'+' | b'-' => 62,
            b'/' | b'_' => 63,
            b'=' | b'\r' | b'\n' | b' ' | b'\t' => continue,
            _ => return None,
        };
        buffer = (buffer << 6) | u32::from(value);
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            out.push((buffer >> bits) as u8);
            buffer &= (1u32 << bits).wrapping_sub(1);
        }
    }
    Some(out)
}

fn read_varint(bytes: &[u8], index: &mut usize) -> Option<u64> {
    let mut value = 0u64;
    let mut shift = 0u32;
    loop {
        let byte = *bytes.get(*index)?;
        *index += 1;
        value |= u64::from(byte & 0x7f) << shift;
        if byte & 0x80 == 0 {
            return Some(value);
        }
        shift = shift.checked_add(7)?;
        if shift >= 64 {
            return None;
        }
    }
}

/// Return the first length-delimited field with the given protobuf field number.
fn protobuf_string_field(bytes: &[u8], wanted: u64) -> Option<String> {
    let mut index = 0usize;
    while index < bytes.len() {
        let key = read_varint(bytes, &mut index)?;
        let field = key >> 3;
        match key & 0x07 {
            0 => {
                read_varint(bytes, &mut index)?;
            }
            1 => {
                index = index.checked_add(8)?;
                if index > bytes.len() {
                    return None;
                }
            }
            2 => {
                let length = usize::try_from(read_varint(bytes, &mut index)?).ok()?;
                let end = index.checked_add(length)?;
                if end > bytes.len() {
                    return None;
                }
                if field == wanted {
                    return String::from_utf8(bytes[index..end].to_vec()).ok();
                }
                index = end;
            }
            5 => {
                index = index.checked_add(4)?;
                if index > bytes.len() {
                    return None;
                }
            }
            _ => return None,
        }
    }
    None
}

fn extract_transcript_params(html: &str) -> Option<&str> {
    let marker = "\"getTranscriptEndpoint\"";
    let start = html.find(marker)? + marker.len();
    let rest = &html[start..];
    let params_marker = "\"params\"";
    let params_start = rest.find(params_marker)? + params_marker.len();
    let after_key = &rest[params_start..];
    let colon = after_key.find(':')? + 1;
    let after_colon = after_key[colon..].trim_start();
    let value = after_colon.strip_prefix('"')?;
    let end = value.find('"')?;
    Some(&value[..end])
}

fn decode_transcript_language(params: &str) -> Option<String> {
    let outer = decode_base64(&String::from_utf8_lossy(&percent_decode(params)))?;
    let inner_params = protobuf_string_field(&outer, 2)?;
    let inner_bytes = decode_base64(&String::from_utf8_lossy(&percent_decode(&inner_params)))?;
    let language = protobuf_string_field(&inner_bytes, 2)?;
    let language = language.trim();
    valid_language_code(language).then(|| language.to_ascii_lowercase())
}

fn original_language_from_html(html: &str) -> Option<String> {
    decode_transcript_language(extract_transcript_params(html)?)
}

async fn fetch_original_language(id: &str) -> Option<String> {
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(8))
        .build()
        .ok()?;
    let response = client
        .get("https://www.youtube.com/watch")
        .query(&[("v", id), ("hl", "zz")])
        .header("Accept-Language", "en-US,en;q=0.9")
        .header("Cookie", "CONSENT=YES+cb.20220419-08-p0.en+FX+917")
        .header(
            "User-Agent",
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 \
             (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        )
        .send()
        .await
        .ok()?;
    if !response.status().is_success() {
        return None;
    }
    let html = response.text().await.ok()?;
    original_language_from_html(&html)
}

pub(crate) async fn original_language(Query(query): Query<LanguageQuery>) -> Json<Value> {
    let Some(id) = valid_video_id(&query.id) else {
        return Json(json!({ "language": null }));
    };
    if let Some(language) = cache_get(id) {
        return Json(json!({ "language": language }));
    }
    let language = fetch_original_language(id).await;
    if let Some(language) = &language {
        cache_put(id.to_string(), language.clone());
    }
    Json(json!({ "language": language }))
}

#[cfg(test)]
mod tests {
    use super::*;

    const ENGLISH_PARAMS: &str = "CgtxTlFYQUM5SVZSdxIOQ2dBU0FtVnVHZ0ElM0QYASozZW5nYWdlbWVudC1wYW5lbC1zZWFyY2hhYmxlLXRyYW5zY3JpcHQtc2VhcmNoLXBhbmVsMAE4AUAB";
    const FRENCH_PARAMS: &str = "CgtmNjR0dGhBTU1GURISQ2dBU0JXWnlMVVpTR2dBJTNEGAEqM2VuZ2FnZW1lbnQtcGFuZWwtc2VhcmNoYWJsZS10cmFuc2NyaXB0LXNlYXJjaC1wYW5lbDABOAFAAQ%3D%3D";

    #[test]
    fn extracts_original_language_from_transcript_fallback_params() {
        assert_eq!(decode_transcript_language(ENGLISH_PARAMS), Some("en".into()));
        assert_eq!(decode_transcript_language(FRENCH_PARAMS), Some("fr-fr".into()));
    }

    #[test]
    fn extract_transcript_params_handles_spacing_and_percent_encoding() {
        let html = r#"{"getTranscriptEndpoint": {"params" : "abc%3D%3D"}}"#;
        assert_eq!(extract_transcript_params(html), Some("abc%3D%3D"));
        assert!(original_language_from_html(html).is_none());
    }

    #[test]
    fn rejects_invalid_video_ids_and_language_codes() {
        assert_eq!(valid_video_id("dQw4w9WgXcQ"), Some("dQw4w9WgXcQ"));
        assert!(valid_video_id("bad id").is_none());
        assert!(valid_video_id("short").is_none());
        assert!(valid_video_id("../../etc/passwd").is_none());
        assert!(valid_language_code("en"));
        assert!(valid_language_code("fr-FR"));
        assert!(!valid_language_code("1"));
        assert!(!valid_language_code("en<script>"));
    }
}
