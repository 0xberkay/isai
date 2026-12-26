import io

import pytest
from PIL import Image

from isai import webverify
from isai.loader import InputError


def encode(image, fmt="PNG"):
    buf = io.BytesIO()
    image.save(buf, fmt)
    return buf.getvalue()


def test_parse_openai_negative_with_signals():
    text = (
        "No OpenAI signals detected\n"
        "We did not find evidence that the content was generated using OpenAI tools.\n"
        "SynthID not detected\n"
        "We did not find a SynthID watermark originating from OpenAI.\n"
        "Content Credentials not detected\n"
    )
    result = webverify.parse_openai(text)
    assert result["detected"] is False
    assert result["headline"] == "No OpenAI signals detected"
    assert result["signals"] == [
        {"name": "SynthID", "detected": False},
        {"name": "Content Credentials", "detected": False},
    ]


def test_parse_openai_positive():
    result = webverify.parse_openai(
        "Generated with OpenAI tools\n"
        "This content was generated using OpenAI tools.\n"
        "SynthID detected\nContent Credentials detected\n"
    )
    assert result["detected"] is True
    assert result["headline"] == "Generated with OpenAI tools"
    assert all(signal["detected"] for signal in result["signals"])


def test_parse_openai_rejects_unknown_page():
    with pytest.raises(InputError):
        webverify.parse_openai("Just a moment...")


def test_parse_synthid_detected():
    text = (
        "Analysis Results\nWatermark detected\n"
        "Very high confidence\nContent Credentials were detected\n"
    )
    result = webverify.parse_synthid("detected", text, "openai")
    assert result == {
        "site": "synthid",
        "detected": True,
        "status": "detected",
        "confidence": "very_high",
        "c2pa": True,
        "partner": "openai",
        "note": None,
    }


def test_parse_synthid_not_detected_and_no_c2pa():
    result = webverify.parse_synthid(
        "not_detected",
        "Watermark not detected\nNo Content Credentials were detected\n",
        "",
    )
    assert result["detected"] is False
    assert result["status"] == "not_detected"
    assert result["confidence"] is None
    assert result["c2pa"] is False
    assert result["partner"] is None
    assert "göstermez" in result["note"]


@pytest.mark.parametrize("status", ["abstention", "not_enough_detail", "low_resolution"])
def test_parse_synthid_abstentions(status):
    result = webverify.parse_synthid(status, "Watermark not detected\n")
    assert result["detected"] is False
    assert result["status"] == status
    assert result["note"]


def test_parse_synthid_quota_is_error():
    with pytest.raises(InputError, match="sınırına"):
        webverify.parse_synthid("image_quota_error", "")


def test_parse_synthid_rejects_unknown_status():
    with pytest.raises(InputError):
        webverify.parse_synthid("weird", "")


def test_upload_file_keeps_supported_bytes(tmp_path):
    raw = encode(Image.new("RGB", (64, 64), "white"), "PNG")
    path = webverify._upload_file(raw, "openai", str(tmp_path))
    assert path.name == "gorsel.png"
    assert path.read_bytes() == raw


def test_upload_file_converts_unsupported_format(tmp_path):
    raw = encode(Image.new("RGB", (64, 64), "white"), "BMP")
    path = webverify._upload_file(raw, "openai", str(tmp_path))
    assert path.name == "gorsel.png"
    with Image.open(path) as image:
        assert image.format == "PNG"
    # SynthID BMP'yi doğrudan kabul eder.
    other = tmp_path / "synthid"
    other.mkdir()
    path = webverify._upload_file(raw, "synthid", str(other))
    assert path.name == "gorsel.bmp"
    assert path.read_bytes() == raw


def test_upload_file_rejects_bad_input(tmp_path):
    with pytest.raises(InputError):
        webverify._upload_file(b"not an image", "openai", str(tmp_path))


def test_auto_flag(monkeypatch):
    for value, expected in (("0", False), ("false", False), ("1", True), ("", True)):
        monkeypatch.setenv("ISAI_OFFICIAL_AUTO", value)
        assert webverify.auto_enabled() is expected
    monkeypatch.delenv("ISAI_OFFICIAL_AUTO", raising=False)
    assert webverify.auto_enabled() is True


def test_profile_dir_custom(monkeypatch, tmp_path):
    monkeypatch.setenv("ISAI_BROWSER_PROFILE", str(tmp_path / "profil"))
    path = webverify.profile_dir("synthid")
    assert path == tmp_path / "profil" / "synthid"
    assert path.is_dir()
