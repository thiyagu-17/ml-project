"""Plain-language charts and headline facts for the Introduction Q&A and Conclusions.

These figures are written for a reader with no technical background: no model
names, no method names, just what the record of completed matches shows.

Reads  public/data/cricsheet-matches-clean.csv
       public/analysis/gradient-xgboost-results.json (best forecast on the test matches)
Writes story-toss.png, story-safe-total.png, story-forecast.png, story-summary.json

Run:  python public/analysis/story_figures.py   (after gradient_xgboost.py)
"""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import pandas as pd

import plot_style as ps

PUBLIC_DIR = Path(__file__).resolve().parents[1]
DATA_DIR = PUBLIC_DIR / "data"
OUTPUT_DIR = PUBLIC_DIR / "analysis"

ODI_BANDS = [(0, 200, "under 200"), (200, 250, "200–249"), (250, 300, "250–299"),
             (300, 350, "300–349"), (350, 1000, "350 or more")]
T20_BANDS = [(0, 120, "under 120"), (120, 140, "120–139"), (140, 160, "140–159"),
             (160, 180, "160–179"), (180, 200, "180–199"), (200, 1000, "200 or more")]


def band_table(frame: pd.DataFrame, bands) -> list[dict]:
    rows = []
    for low, high, label in bands:
        subset = frame[(frame["first_innings_runs"] >= low) & (frame["first_innings_runs"] < high)]
        rows.append({"band": label, "matches": int(len(subset)),
                     "defended_share": round(float(subset["bat_first_won"].mean()), 4)})
    return rows


def figure_toss(clean: pd.DataFrame) -> dict:
    overall = float(clean["toss_winner_won_match"].mean())
    by_choice = clean.groupby("toss_decision")["toss_winner_won_match"].mean()
    labels = ["Won the toss\n(all matches)", "Won the toss,\nchose to bat", "Won the toss,\nchose to field"]
    values = [100 * overall, 100 * by_choice["bat"], 100 * by_choice["field"]]

    figure, axis = ps.new_axes(9.0, 5.0)
    axis.bar(labels, values, color=[ps.TEAL, ps.SAND, ps.SAND], width=0.55)
    axis.axhline(50, color=ps.INK, linestyle="--", linewidth=1.4)
    axis.text(2.42, 51.2, "a coin flip", ha="right", fontsize=10.5, style="italic")
    for position, value in enumerate(values):
        axis.text(position, value + 1.2, f"{value:.1f}%", ha="center", fontsize=12, fontweight="bold")
    axis.set_ylim(0, 70)
    ps.finish(figure, axis, "story-toss.png",
              "Winning the toss barely changes who wins the match",
              "", "Matches won by the side that won the toss (%)")
    return {"toss_winner_wins": round(overall, 4),
            "chose_bat_wins": round(float(by_choice["bat"]), 4),
            "chose_field_wins": round(float(by_choice["field"]), 4)}


def figure_safe_total(clean: pd.DataFrame) -> dict:
    odi = band_table(clean[clean["match_type"] == "ODI"], ODI_BANDS)
    t20 = band_table(clean[clean["match_type"] == "T20"], T20_BANDS)

    figure, axes = ps.plt.subplots(1, 2, figsize=(13.0, 5.0), sharey=True)
    for axis, rows, title, colour in [(axes[0], odi, "Fifty-over matches", ps.FORMAT_COLOURS["ODI"]),
                                      (axes[1], t20, "Twenty-over matches", ps.FORMAT_COLOURS["T20"])]:
        axis.grid(alpha=0.16, axis="y")
        axis.set_axisbelow(True)
        axis.spines[["top", "right"]].set_visible(False)
        shares = [100 * row["defended_share"] for row in rows]
        axis.bar([row["band"] for row in rows], shares, color=colour, width=0.62)
        axis.axhline(50, color=ps.INK, linestyle="--", linewidth=1.3)
        for position, (row, share) in enumerate(zip(rows, shares)):
            axis.text(position, share + 1.5, f"{share:.0f}%", ha="center", fontsize=11, fontweight="bold")
        axis.set_title(title, fontsize=12.5, fontweight="bold", loc="left")
        axis.set_xlabel("Runs scored by the side batting first")
        axis.tick_params(axis="x", labelsize=9.5)
        axis.set_ylim(0, 105)
    axes[0].set_ylabel("Totals successfully defended (%)")
    figure.suptitle("How often a first-innings total holds up", fontsize=14, fontweight="bold",
                    x=0.01, ha="left")
    ps.save(figure, "story-safe-total.png")
    return {"odi_bands": odi, "t20_bands": t20}


def figure_forecast(best_accuracy: float, baseline: float) -> None:
    """Two grids of 100 matches: a blind guess against the best forecast."""
    figure, axes = ps.plt.subplots(1, 2, figsize=(11.0, 5.4))
    for axis, share, title in [
            (axes[0], baseline, "Always guessing the more common result"),
            (axes[1], best_accuracy, "Using what the first innings showed")]:
        filled = int(round(100 * share))
        axis.set_xlim(-0.6, 9.6)
        axis.set_ylim(-0.6, 9.6)
        axis.set_aspect("equal")
        axis.axis("off")
        for index in range(100):
            row, column = divmod(index, 10)
            axis.scatter(column, 9 - row, s=330, marker="o",
                         color=ps.TEAL if index < filled else "#ddd5c2", edgecolor="none")
        axis.set_title(f"{title}\n{filled} of every 100 results called correctly",
                       fontsize=12, fontweight="bold", loc="left", pad=10)
    figure.suptitle("Calling the result at the halfway point of a match", fontsize=14,
                    fontweight="bold", x=0.01, ha="left")
    ps.save(figure, "story-forecast.png")


def main() -> None:
    clean = pd.read_csv(DATA_DIR / "cricsheet-matches-clean.csv")
    part5 = json.loads((OUTPUT_DIR / "gradient-xgboost-results.json").read_text(encoding="utf-8"))
    best = part5["comparison"][0]

    summary = {"matches": int(len(clean)), "years": [int(clean["year"].min()), int(clean["year"].max())]}
    summary["defended_share"] = round(float(clean["bat_first_won"].mean()), 4)
    summary["defended_share_by_format"] = (
        clean.groupby("match_type")["bat_first_won"].mean().round(4).to_dict())
    summary.update(figure_toss(clean))
    summary.update(figure_safe_total(clean))
    figure_forecast(best["accuracy"], part5["majority_class_baseline"])

    summary["run_rate_by_format"] = clean.groupby("match_type")["first_innings_run_rate"].mean().round(2).to_dict()
    summary["median_total_by_format"] = clean.groupby("match_type")["first_innings_runs"].median().to_dict()
    summary["boundary_share_by_format"] = clean.groupby("match_type")["boundary_share"].mean().round(4).to_dict()
    summary["dot_ball_share_by_format"] = clean.groupby("match_type")["dot_ball_share"].mean().round(4).to_dict()

    # Has scoring become faster? Compare each format's first and last five complete seasons.
    trend = {}
    for fmt, frame in clean.groupby("match_type"):
        yearly = frame.groupby("year")["first_innings_run_rate"].agg(["mean", "count"])
        yearly = yearly[(yearly["count"] >= 15) & (yearly.index < clean["year"].max())]
        first, last = yearly.index[:5], yearly.index[-5:]
        trend[fmt] = {
            "early_years": [int(first.min()), int(first.max())],
            "early_run_rate": round(float(frame[frame["year"].isin(first)]["first_innings_run_rate"].mean()), 2),
            "recent_years": [int(last.min()), int(last.max())],
            "recent_run_rate": round(float(frame[frame["year"].isin(last)]["first_innings_run_rate"].mean()), 2),
        }
    summary["scoring_trend"] = trend
    # The same comparison restricted to the ten sides that played most, so that
    # the growing number of newer cricketing nations does not hide the change.
    regulars = pd.concat([clean["team_a"], clean["team_b"]]).value_counts().head(10).index
    established = clean[clean["team_a"].isin(regulars) & clean["team_b"].isin(regulars)]
    summary["scoring_trend_established_sides"] = {}
    for fmt, frame in established.groupby("match_type"):
        years = sorted(frame["year"].unique())
        years = [y for y in years if y < clean["year"].max()]
        summary["scoring_trend_established_sides"][fmt] = {
            "early_run_rate": round(float(frame[frame["year"].isin(years[:5])]["first_innings_run_rate"].mean()), 2),
            "recent_run_rate": round(float(frame[frame["year"].isin(years[-5:])]["first_innings_run_rate"].mean()), 2),
            "early_years": [int(years[0]), int(years[4])], "recent_years": [int(years[-5]), int(years[-1])]}

    summary["powerplay_total_correlation"] = round(
        float(clean["powerplay_runs"].corr(clean["first_innings_runs"])), 3)
    summary["powerplay_total_correlation_by_format"] = {
        fmt: round(float(frame["powerplay_runs"].corr(frame["first_innings_runs"])), 3)
        for fmt, frame in clean.groupby("match_type")}
    summary["best_forecast_accuracy"] = best["accuracy"]
    summary["best_forecast_correct"] = best["correct"]
    summary["forecast_range"] = [part5["comparison"][-1]["accuracy"], best["accuracy"]]
    summary["blind_guess_accuracy"] = part5["majority_class_baseline"]
    summary["test_matches"] = part5["test_rows"]

    with open(OUTPUT_DIR / "story-summary.json", "w", encoding="utf-8") as handle:
        json.dump(summary, handle, indent=2)
    print(json.dumps(summary, indent=1))


if __name__ == "__main__":
    main()
