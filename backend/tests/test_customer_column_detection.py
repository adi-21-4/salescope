import pandas as pd
import pytest

from app.services.ingestion.column_detector import detect_columns


def _roles(**columns) -> dict:
    return {c.column: c.role for c in detect_columns(pd.DataFrame({k.replace("_", " "): v for k, v in columns.items()}))}


@pytest.mark.parametrize("header", ["Customer_Name", "Client_Name", "Customer", "Party_Name", "CustomerName"])
def test_customer_name_is_not_mistaken_for_the_product(header):
    roles = _roles(**{header: ["Asha Rao", "Vikram Shah", "Meera Iyer"], "Product_Name": ["Mug", "Lamp", "Tote"]})
    assert roles == {header.replace("_", " "): "customer_id", "Product Name": "product"}


def test_id_is_preferred_over_name():
    roles = _roles(Customer_Name=["Asha", "Vikram", "Meera"], Client_ID=["C-1", "C-2", "C-3"])
    assert roles == {"Customer Name": None, "Client ID": "customer_id"}


def test_other_customer_columns_are_left_alone():
    assert _roles(Customer_Type=["Retail", "Trade", "Online"])["Customer Type"] != "customer_id"
