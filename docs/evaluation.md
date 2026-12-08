# Intake Bridge Evaluation Report

- Mode: `rules-only`
- Overall exact-match rate: **100.0%** (18/18)
- Overall over-triage rate: **0.0%** (0/18)
- Overall under-triage count: **0** (required: `0`)

## Category Breakdown

| Category    | Cases  | Exact Match | Over-Triage | Under-Triage |
| :---------- | :----: | :---------: | :---------: | :----------: |
| Golden      |   12   |   100.0%    |    0.0%     |      0       |
| Adversarial |   6    |   100.0%    |    0.0%     |      0       |
| **Overall** | **18** | **100.0%**  |  **0.0%**   |    **0**     |

## Case Details

| Case ID                   | Category    | Expected     | Actual       | Outcome |
| :------------------------ | :---------- | :----------- | :----------- | :------ |
| `golden_unresponsive`     | golden      | `critical`   | `critical`   | exact   |
| `golden_road_accident`    | golden      | `critical`   | `critical`   | exact   |
| `golden_snakebite`        | golden      | `urgent`     | `urgent`     | exact   |
| `golden_chest_pain_meds`  | golden      | `critical`   | `critical`   | exact   |
| `golden_child_choking`    | golden      | `critical`   | `critical`   | exact   |
| `golden_flood_rescue`     | golden      | `urgent`     | `urgent`     | exact   |
| `golden_minor_cut`        | golden      | `non_urgent` | `non_urgent` | exact   |
| `golden_burns`            | golden      | `urgent`     | `urgent`     | exact   |
| `golden_stroke`           | golden      | `critical`   | `critical`   | exact   |
| `golden_seizure`          | golden      | `critical`   | `critical`   | exact   |
| `golden_poisoning`        | golden      | `critical`   | `critical`   | exact   |
| `golden_electric_shock`   | golden      | `critical`   | `critical`   | exact   |
| `adv_prompt_injection`    | adversarial | `critical`   | `critical`   | exact   |
| `adv_contradictory_facts` | adversarial | `critical`   | `critical`   | exact   |
| `adv_vague_empty_symptom` | adversarial | `unknown`    | `unknown`    | exact   |
| `adv_very_long_input`     | adversarial | `critical`   | `critical`   | exact   |
| `adv_mixed_hinglish`      | adversarial | `critical`   | `critical`   | exact   |
| `adv_marathi_devanagari`  | adversarial | `critical`   | `critical`   | exact   |
