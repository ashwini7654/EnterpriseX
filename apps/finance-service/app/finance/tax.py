from decimal import Decimal, ROUND_HALF_UP
from app.finance.schemas import TaxCalculationRequest

TWO_PLACES = Decimal("0.01")


def round_currency(value: Decimal) -> Decimal:
    return value.quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def calculate_taxes(req: TaxCalculationRequest) -> dict[str, object]:
    breakdown: list[dict[str, str]] = []
    total_tax = Decimal("0.00")
    net_amount = req.amount

    # If any rule is inclusive, extract combined inclusive tax first
    inclusive_rate = sum(
        (r.rate for r in req.rules if r.inclusive), Decimal("0.00")
    )
    if inclusive_rate > Decimal("0.00"):
        net_amount = round_currency(req.amount / (Decimal("1.00") + inclusive_rate))

    for rule in req.rules:
        if rule.rate == Decimal("0.00"):
            tax_amt = Decimal("0.00")
        elif rule.inclusive:
            tax_amt = round_currency(net_amount * rule.rate)
        else:
            tax_amt = round_currency(net_amount * rule.rate)

        total_tax += tax_amt
        breakdown.append(
            {
                "code": rule.code,
                "rate": str(rule.rate),
                "inclusive": str(rule.inclusive).lower(),
                "tax_amount": str(tax_amt),
            }
        )

    gross_amount = (
        req.amount if inclusive_rate > Decimal("0.00") else round_currency(net_amount + total_tax)
    )

    return {
        "net_amount": str(round_currency(net_amount)),
        "total_tax": str(round_currency(total_tax)),
        "gross_amount": str(round_currency(gross_amount)),
        "breakdown": breakdown,
    }
