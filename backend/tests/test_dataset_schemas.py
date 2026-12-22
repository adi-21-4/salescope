import pytest
from pydantic import ValidationError

from app.schemas.dataset import RenameDatasetRequest


@pytest.mark.parametrize(
    ("given", "stored"),
    [
        ("  Gift   shop \n June ", "Gift shop June"),
        ("दुकान 🛍️", "दुकान 🛍️"),
        ("a\x00b", "ab"),
        ("   ", None),
        ("", None),
        (None, None),
    ],
)
def test_rename_tidies_name_and_treats_blank_as_reset(given, stored):
    assert RenameDatasetRequest(name=given).name == stored


def test_rename_limits_length_after_tidying():
    assert RenameDatasetRequest(name=" " * 50 + "x" * 120).name == "x" * 120
    with pytest.raises(ValidationError):
        RenameDatasetRequest(name="x" * 121)


def test_rename_requires_a_name_field():
    with pytest.raises(ValidationError):
        RenameDatasetRequest()
