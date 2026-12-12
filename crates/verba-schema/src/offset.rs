//! Offset handling. Engines report different units; Verba keeps a single
//! internal representation (UTF-8 bytes) and converts to UTF-16 exactly once,
//! when producing highlights for the browser.

use serde::{Deserialize, Serialize};

/// Offsets measured in UTF-8 bytes. This is the crate's internal unit.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct ByteRange {
    pub start: usize,
    pub end: usize,
}

impl ByteRange {
    pub fn new(start: usize, end: usize) -> Self {
        Self { start, end }
    }

    pub fn len(&self) -> usize {
        self.end.saturating_sub(self.start)
    }

    pub fn is_empty(&self) -> bool {
        self.end <= self.start
    }

    /// Half-open interval overlap test. Adjacent ranges do not overlap.
    pub fn overlaps(&self, other: &ByteRange) -> bool {
        self.start < other.end && other.start < self.end
    }

    /// Whether `other` lies fully inside this range (inclusive of ends).
    pub fn contains(&self, other: &ByteRange) -> bool {
        self.start <= other.start && other.end <= self.end
    }
}

/// Offsets measured in Unicode scalar values (chars).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct CharRange {
    pub start: usize,
    pub end: usize,
}

/// Offsets measured in UTF-16 code units. This is what the browser uses.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct Utf16Range {
    pub start: usize,
    pub end: usize,
}

/// A precomputed map between the three offset units for one string.
#[derive(Debug, Clone)]
pub struct OffsetMap {
    /// `(byte offset, utf16 offset)` for each char, in order.
    entries: Vec<(usize, usize)>,
    len_bytes: usize,
    len_utf16: usize,
}

impl OffsetMap {
    pub fn new(text: &str) -> Self {
        let mut entries = Vec::new();
        let mut utf16 = 0usize;
        for (byte, ch) in text.char_indices() {
            entries.push((byte, utf16));
            utf16 += ch.len_utf16();
        }
        Self {
            entries,
            len_bytes: text.len(),
            len_utf16: utf16,
        }
    }

    fn char_count(&self) -> usize {
        self.entries.len()
    }

    /// Byte offset of a char index (accepts `char_count()` for the end).
    pub fn char_to_byte(&self, char_index: usize) -> Option<usize> {
        if char_index == self.char_count() {
            Some(self.len_bytes)
        } else {
            self.entries.get(char_index).map(|e| e.0)
        }
    }

    pub fn char_to_utf16(&self, char_index: usize) -> Option<usize> {
        if char_index == self.char_count() {
            Some(self.len_utf16)
        } else {
            self.entries.get(char_index).map(|e| e.1)
        }
    }

    pub fn byte_to_char(&self, byte: usize) -> Option<usize> {
        if byte == self.len_bytes {
            return Some(self.char_count());
        }
        self.entries.binary_search_by_key(&byte, |e| e.0).ok()
    }

    pub fn utf16_to_char(&self, utf16: usize) -> Option<usize> {
        if utf16 == self.len_utf16 {
            return Some(self.char_count());
        }
        self.entries.binary_search_by_key(&utf16, |e| e.1).ok()
    }

    pub fn byte_to_utf16(&self, byte: usize) -> Option<usize> {
        self.byte_to_char(byte).and_then(|c| self.char_to_utf16(c))
    }

    pub fn utf16_to_byte(&self, utf16: usize) -> Option<usize> {
        self.utf16_to_char(utf16)
            .and_then(|c| self.char_to_byte(c))
    }

    /// Convert a byte range to a char range.
    pub fn bytes_to_chars(&self, range: ByteRange) -> Option<CharRange> {
        Some(CharRange {
            start: self.byte_to_char(range.start)?,
            end: self.byte_to_char(range.end)?,
        })
    }

    /// Convert a byte range to a UTF-16 range (the only path the browser needs).
    pub fn bytes_to_utf16(&self, range: ByteRange) -> Option<Utf16Range> {
        Some(Utf16Range {
            start: self.byte_to_utf16(range.start)?,
            end: self.byte_to_utf16(range.end)?,
        })
    }

    pub fn utf16_to_bytes(&self, range: Utf16Range) -> Option<ByteRange> {
        Some(ByteRange {
            start: self.utf16_to_byte(range.start)?,
            end: self.utf16_to_byte(range.end)?,
        })
    }

    /// Convert a char range to a byte range.
    pub fn chars_to_bytes(&self, range: CharRange) -> Option<ByteRange> {
        Some(ByteRange {
            start: self.char_to_byte(range.start)?,
            end: self.char_to_byte(range.end)?,
        })
    }

    /// Convert a char range to a UTF-16 range.
    pub fn chars_to_utf16(&self, range: CharRange) -> Option<Utf16Range> {
        Some(Utf16Range {
            start: self.char_to_utf16(range.start)?,
            end: self.char_to_utf16(range.end)?,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn converts_ascii() {
        let map = OffsetMap::new("hello");
        assert_eq!(map.byte_to_char(3), Some(3));
        assert_eq!(map.byte_to_utf16(3), Some(3));
        assert_eq!(map.utf16_to_byte(3), Some(3));
    }

    #[test]
    fn converts_multibyte_accents() {
        // "é" is 2 bytes, 1 char, 1 utf16 unit.
        let map = OffsetMap::new("été");
        assert_eq!(map.byte_to_char(2), Some(1));
        assert_eq!(map.byte_to_utf16(2), Some(1));
        assert_eq!(map.byte_to_utf16(3), Some(2));
        assert_eq!(map.char_to_byte(2), Some(3));
        assert_eq!(map.char_to_byte(3), Some(5));
    }

    #[test]
    fn converts_emoji_surrogate_pairs() {
        // "👍" is 4 bytes, 1 char, 2 utf16 units.
        let map = OffsetMap::new("a👍b");
        assert_eq!(map.char_to_utf16(1), Some(1));
        assert_eq!(map.char_to_utf16(2), Some(3));
        assert_eq!(map.byte_to_utf16(5), Some(3));
        assert_eq!(map.utf16_to_byte(3), Some(5));
        assert_eq!(
            map.bytes_to_utf16(ByteRange::new(1, 5)),
            Some(Utf16Range { start: 1, end: 3 })
        );
    }

    #[test]
    fn end_of_string_is_valid() {
        let map = OffsetMap::new("ab");
        assert_eq!(map.char_to_byte(2), Some(2));
        assert_eq!(map.char_to_utf16(2), Some(2));
        assert_eq!(map.byte_to_char(2), Some(2));
        assert_eq!(map.utf16_to_char(2), Some(2));
        assert_eq!(
            map.bytes_to_utf16(ByteRange::new(0, 2)),
            Some(Utf16Range { start: 0, end: 2 })
        );
    }
}
