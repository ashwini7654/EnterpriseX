import csv
import io
import json
from app.finance.schemas import ExportRequest


def generate_export(req: ExportRequest) -> dict[str, object]:
    if req.format == "json":
        payload = {
            "report_type": req.report_type,
            "row_count": len(req.rows),
            "rows": req.rows,
        }
        return {
            "format": "json",
            "content": json.dumps(payload, sort_keys=True),
        }

    # Deterministic CSV with sorted column headers
    output = io.StringIO()
    if not req.rows:
        output.write("")
    else:
        headers = sorted({k for row in req.rows for k in row.keys()})
        writer = csv.DictWriter(output, fieldnames=headers, lineterminator="\n")
        writer.writeheader()
        for row in req.rows:
            writer.writerow({h: row.get(h, "") for h in headers})

    return {
        "format": "csv",
        "content": output.getvalue(),
    }
