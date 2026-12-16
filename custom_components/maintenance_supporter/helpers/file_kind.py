"""What an uploaded file is, by its first bytes.

The type of an upload was the one its sender named: the browser's guess from
the file's ending, or whatever a script wrote into the form. It decides how
the file is served (a PDF and five image types open in the browser, anything
else is a download), whether its text is read, and it was the whole test of
"this is a photo" for somebody who may send nothing else.

A file of one of those types begins with a mark of its own. :func:`sniff`
reads it; :func:`settled_type` says what an upload is stored as:

* a file that names a type with a mark and carries the mark of another one
  (a JPEG saved as ``.png``) is stored as what it is;
* a file that names none (``application/octet-stream``, as some pickers on
  phones send a PDF) and carries a mark is stored as what it is, so it gets
  its preview and its text is read;
* a file that names a type with a mark and carries none (a web page saved as
  ``.pdf``) is not that type: ``None``. The upload view stores it as a plain
  download for somebody who may write, and refuses it as a photo.

No Home Assistant import: plain bytes in, a type out.
"""

from __future__ import annotations

#: As many bytes as :func:`sniff` looks at. A PDF's mark may sit anywhere in
#: the first 1024 bytes (the file format's own rule, which the viewers follow).
HEAD_BYTES = 1024

GENERIC_TYPE = "application/octet-stream"

#: Other names senders use for the same type.
_ALIASES = {
    "image/jpg": "image/jpeg",
    "image/pjpeg": "image/jpeg",
    "image/x-png": "image/png",
    "image/heif": "image/heic",
    "image/heic-sequence": "image/heic",
    "image/heif-sequence": "image/heic",
    "image/x-ms-bmp": "image/bmp",
    "image/tif": "image/tiff",
    "application/x-pdf": "application/pdf",
    "application/acrobat": "application/pdf",
}
#: Names that say nothing about the content.
_GENERIC = frozenset({"", GENERIC_TYPE, "binary/octet-stream", "application/x-download", "application/download", "application/unknown"})

#: The types :func:`sniff` knows, a photo's among them.
RASTER_IMAGES = frozenset({"image/png", "image/jpeg", "image/gif", "image/webp", "image/heic", "image/avif", "image/tiff", "image/bmp"})
MARKED_TYPES = RASTER_IMAGES | {"application/pdf"}

_HEIC_BRANDS = frozenset({b"heic", b"heix", b"hevc", b"hevx", b"heim", b"heis", b"hevm", b"hevs", b"mif1", b"msf1"})
_AVIF_BRANDS = frozenset({b"avif", b"avis"})


def canonical(declared: str) -> str:
    """A named type in lower case, without parameters, under its usual name."""
    plain = declared.split(";", 1)[0].strip().lower()
    return _ALIASES.get(plain, plain)


def sniff(head: bytes, *, weak: bool = False) -> str | None:
    """The type whose mark ``head`` (a file's first bytes) carries, or None.

    ``weak``: also the mark of a bitmap, which is two letters and proves
    little on its own; asked only for a file that says it is one.
    """
    if head.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if head.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if head.startswith((b"GIF87a", b"GIF89a")):
        return "image/gif"
    if head[:4] == b"RIFF" and head[8:12] == b"WEBP":
        return "image/webp"
    if head[4:8] == b"ftyp":
        # The file's first box names what it holds: the main brand, then
        # the ones it is compatible with (a phone may put its own first).
        # A video (isom, mp42, qt) has the same box and none of these.
        end = min(int.from_bytes(head[:4], "big"), len(head))
        brands = {head[8:12], *(head[at : at + 4] for at in range(16, end - 3, 4))}
        if brands & _AVIF_BRANDS:
            return "image/avif"
        if brands & _HEIC_BRANDS:
            return "image/heic"
    if head.startswith((b"II*\x00", b"MM\x00*")):
        return "image/tiff"
    if b"%PDF-" in head[:HEAD_BYTES]:
        return "application/pdf"
    if weak and head.startswith(b"BM") and len(head) >= 14:
        return "image/bmp"
    return None


def settled_type(declared: str, head: bytes) -> str | None:
    """The type an upload is stored under, given the one its sender named and
    its first :data:`HEAD_BYTES` bytes. ``None``: it names a type that has a
    mark, and does not carry one."""
    named = canonical(declared)
    found = sniff(head, weak=named == "image/bmp")
    if named in MARKED_TYPES:
        return found
    if found is not None and (named in _GENERIC or named.startswith("image/")):
        return found
    return named or GENERIC_TYPE


def is_photo(kind: str | None) -> bool:
    """Whether a settled type is a picture a camera or a gallery gives."""
    return kind in RASTER_IMAGES
