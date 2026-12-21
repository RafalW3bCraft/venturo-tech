from backend.api import costs


def payload(**overrides):
    data = {
        "shift_start": "2026-12-20T00:00:00Z",
        "shift_end": "2026-12-20T00:02:00Z",
        "intervals": [
            {
                "id": "a",
                "start": "2026-12-20T00:00:10Z",
                "end": "2026-12-20T00:00:40Z",
                "status": "confirmed",
                "label": "Jam",
            },
            {
                "id": "b",
                "start": "2026-12-20T00:00:30Z",
                "end": "2026-12-20T00:01:10Z",
                "status": "confirmed",
                "label": "Overlap",
            },
        ],
        "breaks": [
            {
                "id": "br",
                "start": "2026-12-20T00:00:50Z",
                "end": "2026-12-20T00:01:00Z",
            }
        ],
        "rate_minor": 60000,
        "currency": "INR",
        "basis": "Supervisor estimate",
    }
    data.update(overrides)
    return data


def test_union_break_exclusion_and_rupee_estimate():
    result = costs.compute(costs.normalize(costs.CostInput(**payload())))
    assert result["confirmed_seconds"] == 60
    assert result["planned_excluded_seconds"] == 10
    assert result["eligible_seconds"] == 50
    assert result["estimated_cost_minor"] == 50000


def test_missing_rate_is_unknown_and_zero_is_valid():
    missing = costs.compute(
        costs.normalize(costs.CostInput(**payload(rate_minor=None, basis="")))
    )
    assert missing["estimated_cost_minor"] is None
    zero = costs.compute(
        costs.normalize(costs.CostInput(**payload(rate_minor=0)))
    )
    assert zero["estimated_cost_minor"] == 0


def test_rate_requires_basis_and_aware_times():
    import pydantic

    for bad in (
        payload(basis=" "),
        payload(shift_start="2026-12-20T00:00:00"),
        payload(shift_end="2026-12-19T23:00:00Z"),
        payload(
            intervals=[
                {
                    "id": "x",
                    "start": "2026-12-20T00:00:40Z",
                    "end": "2026-12-20T00:00:10Z",
                    "status": "confirmed",
                    "label": "",
                }
            ]
        ),
        payload(rate_minor=-1),
        payload(currency="inr"),
    ):
        try:
            costs.CostInput(**bad)
        except pydantic.ValidationError:
            continue
        raise AssertionError("invalid payload accepted: " + repr(bad))


def test_suspected_and_dismissed_are_separate():
    data = payload()
    data["intervals"] = [
        *data["intervals"],
        {
            "id": "c",
            "start": "2026-12-20T00:01:10Z",
            "end": "2026-12-20T00:01:50Z",
            "status": "suspected",
            "label": "Check",
        },
        {
            "id": "d",
            "start": "2026-12-20T00:00:00Z",
            "end": "2026-12-20T00:02:00Z",
            "status": "dismissed",
            "label": "Dismissed",
        },
    ]
    result = costs.compute(costs.normalize(costs.CostInput(**data)))
    assert result["eligible_seconds"] == 50
    assert result["suspected_seconds"] == 40


def test_overnight_shift_clips_and_rounds_half_up():
    data = payload(
        shift_start="2026-12-20T22:00:00+05:30",
        shift_end="2026-12-21T06:00:00+05:30",
        intervals=[
            {
                "id": "overnight",
                "start": "2026-12-20T21:30:00+05:30",
                "end": "2026-12-20T22:05:00+05:30",
                "status": "confirmed",
                "label": "Straddles start",
            }
        ],
        breaks=[],
    )
    result = costs.compute(costs.normalize(costs.CostInput(**data)))
    assert result["eligible_seconds"] == 300
    assert costs.cost_minor(30, 1) == 1
    assert costs.cost_minor(29, 1) == 0
