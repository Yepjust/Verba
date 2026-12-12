//! End-to-end acceptance checks that exercise the rewrite -> diff pipeline the
//! way the server will, using recorded model responses.

use verba_schema::{diff_to_hunks, IssueKind, Mode};

const SAMPLE: &str =
    "Yesterday I goed to the market with my amie, and we buyed two kilo of tomatoes.";

#[test]
fn acceptance_sample_produces_three_hunks_and_keeps_amie() {
    // Recorded rewrite from the model (a fixture in the real system).
    let rewrite =
        "Yesterday I went to the market with my amie, and we bought two kilos of tomatoes.";

    let result = diff_to_hunks(SAMPLE, rewrite, Mode::Correct, "p0");
    assert!(result.dropped.is_empty());

    let replacements: Vec<&str> = result.hunks.iter().map(|h| h.replacement.as_str()).collect();
    assert_eq!(replacements, ["went", "bought", "kilos"]);
    // Nothing highlights "amie" because the rewrite left it unchanged.
    assert!(result.hunks.iter().all(|h| h.original != "amie"));
}

#[test]
fn verbatim_rewrite_yields_zero_hunks_and_no_error() {
    let result = diff_to_hunks(SAMPLE, SAMPLE, Mode::Correct, "p0");
    assert!(result.hunks.is_empty());
    assert!(result.dropped.is_empty());
}

#[test]
fn same_input_twice_gives_identical_hunks() {
    let rewrite =
        "Yesterday I went to the market with my amie, and we bought two kilos of tomatoes.";
    let a = diff_to_hunks(SAMPLE, rewrite, Mode::Correct, "p0");
    let b = diff_to_hunks(SAMPLE, rewrite, Mode::Correct, "p0");
    assert_eq!(a.hunks, b.hunks);
}

#[test]
fn mode_default_kind_is_used_for_non_trivial_edits() {
    let a = diff_to_hunks("goed", "went", Mode::Correct, "p0");
    let b = diff_to_hunks("goed", "went", Mode::Better, "p0");
    let c = diff_to_hunks("goed", "went", Mode::Polished, "p0");
    assert_eq!(a.hunks[0].kind, IssueKind::Grammar);
    assert_eq!(b.hunks[0].kind, IssueKind::WordChoice);
    assert_eq!(c.hunks[0].kind, IssueKind::Style);
}
