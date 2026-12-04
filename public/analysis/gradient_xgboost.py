"""Gradient boosting and XGBoost for the Part 5 tabs, plus the final comparison.

Both models answer the same question as every other classifier on the site:
at the innings break, will the first-innings total be defended or chased down?
They use the same disjoint 70/30 split (supervised-train.csv and
supervised-test.csv, matched by match_id) and the same one-hot encoded inputs
as AdaBoost, so every accuracy on the site is measured on the same test rows.

Rule followed throughout: the test set is never used to choose anything.
The training set is split once more into a fitting part (75%) and a validation
part (25%). Every setting, every tree count and XGBoost's early stopping are
decided on the validation part. Each chosen model is then refitted on the whole
training set and scored once on the test set.

Gradient boosting's settings and tree count are chosen by the lowest validation
log loss, the "validation error" plotted as trees are added. Log loss changes
smoothly; accuracy on about a thousand validation rows moves in small jumps.
XGBoost stops early on validation log loss as well, and its settings are then
compared by validation accuracy at the early-stopped round, with ties going to
the lower log loss.

Reads  public/data/cricsheet-matches-clean.csv
       public/data/supervised-train.csv, public/data/supervised-test.csv
       public/analysis/supervised-results.json            (Part 3 models)
       public/analysis/regression-adaboost-results.json   (Part 4 models)
Writes figures, gradient-boosting/xgboost CSVs and gradient-xgboost-results.json

Run:  python public/analysis/gradient_xgboost.py
"""

from __future__ import annotations

import json
import warnings
from pathlib import Path

import numpy as np
import pandas as pd
import xgboost as xgb
from sklearn.ensemble import GradientBoostingClassifier
from sklearn.metrics import accuracy_score, confusion_matrix, log_loss, roc_auc_score
from sklearn.model_selection import StratifiedKFold, cross_val_score, train_test_split

import plot_style as ps
from regression_adaboost import CATEGORICAL, boosting_frame, load_inputs, table
from supervised_models import SHORT, plot_confusion

PUBLIC_DIR = Path(__file__).resolve().parents[1]
DATA_DIR = PUBLIC_DIR / "data"
OUTPUT_DIR = PUBLIC_DIR / "analysis"
RANDOM_STATE = 42

warnings.filterwarnings("ignore", message="X does not have valid feature names")

GB_RATES = [0.02, 0.05, 0.1, 0.3]
GB_DEPTHS = [1, 2, 3, 4]
GB_MAX_TREES = 1000

XGB_RATES = [0.02, 0.05, 0.1, 0.3]
XGB_DEPTHS = [1, 2, 3, 4, 6]
XGB_LAMBDAS = [0, 1, 5, 20, 50]
XGB_GAMMAS = [0, 0.5, 1, 2, 5]
XGB_MAX_ROUNDS = 3000
XGB_PATIENCE = 50


def pretty(columns):
    return [SHORT.get(c, c) for c in columns]


# --------------------------------------------------------------------------
# Shared data preparation
# --------------------------------------------------------------------------


def prepare(clean, train, test):
    raw_train, X_train = boosting_frame(clean, train["match_id"].to_numpy())
    _, X_test = boosting_frame(clean, test["match_id"].to_numpy())
    X_test = X_test.reindex(columns=X_train.columns, fill_value=0)
    y_train = pd.Series((train["LABEL"] == "Defended").astype(int).to_numpy(), index=X_train.index)
    y_test = pd.Series((test["LABEL"] == "Defended").astype(int).to_numpy(), index=X_test.index)

    # The same 75/25 fitting/validation split of the training set that AdaBoost used.
    X_fit, X_val, y_fit, y_val = train_test_split(
        X_train, y_train, test_size=0.25, random_state=RANDOM_STATE, stratify=y_train)
    assert not set(X_fit.index) & set(X_val.index)
    assert not (set(X_fit.index) | set(X_val.index)) & set(X_test.index)

    def export(X, y, name):
        frame = X.copy()
        frame.insert(0, "match_id", X.index)
        frame["LABEL"] = np.where(y.to_numpy() == 1, "Defended", "Chased")
        frame.to_csv(DATA_DIR / name, index=False)

    export(X_train, y_train, "gradient-boosting-train.csv")
    export(X_test, y_test, "gradient-boosting-test.csv")
    export(X_fit, y_fit, "xgboost-fit.csv")
    export(X_val, y_val, "xgboost-validation.csv")
    export(X_test, y_test, "xgboost-test.csv")

    def labelled(X, y):
        frame = X.head(6).copy()
        frame.insert(0, "Match ID", X.index[:6].astype(str))
        frame.insert(0, "LABEL", np.where(y.to_numpy()[:6] == 1, "Defended", "Chased"))
        frame.columns = pretty(frame.columns)
        return frame.round(3)

    wide = {"wrap": 10, "width": 16}
    table(labelled(X_train, y_train), "gb-data-sample.png",
          "Labelled, fully numeric data for gradient boosting",
          f"{len(X_train) + len(X_test):,} matches x {X_train.shape[1]} inputs; "
          "the last six columns are the one-hot encoded categories", **wide)
    table(labelled(X_train, y_train), "gb-train-sample.png",
          f"Gradient boosting training set: first 6 of {len(X_train):,} rows",
          "The same training matches as every other classifier on the site", **wide)
    table(labelled(X_test, y_test), "gb-test-sample.png",
          f"Gradient boosting testing set: first 6 of {len(X_test):,} rows",
          "Scored once, after the settings were fixed", **wide)

    before = raw_train[CATEGORICAL].head(6).reset_index()
    before.columns = ["Match ID"] + CATEGORICAL
    onehot = [c for c in X_train.columns if c.startswith(tuple(f"{c}_" for c in CATEGORICAL))]
    after = X_train[onehot].head(6).reset_index()
    after = after.rename(columns={after.columns[0]: "Match ID"})
    table(before, "xgb-onehot-before.png",
          "Before encoding: three categorical columns stored as text",
          "XGBoost needs numbers, so 'ODI', 'female' and 'field' cannot be used as they are")
    table(after, "xgb-onehot-after.png",
          "After one-hot encoding with pandas.get_dummies",
          "Each category becomes its own 0/1 column; every row has exactly one 1 per original column")
    table(labelled(X_fit, y_fit), "xgb-fit-sample.png",
          f"XGBoost fitting set: first 6 of {len(X_fit):,} rows (75% of the training set)",
          "The trees are grown on these rows while settings are being chosen", **wide)
    table(labelled(X_val, y_val), "xgb-validation-sample.png",
          f"XGBoost validation set: first 6 of {len(X_val):,} rows (25% of the training set)",
          "Used for early stopping and for comparing settings; never used to grow a tree", **wide)
    table(labelled(X_test, y_test), "xgb-test-sample.png",
          f"XGBoost testing set: first 6 of {len(X_test):,} rows",
          "Kept out of fitting, early stopping and tuning; scored once at the end", **wide)
    return X_train, X_test, y_train, y_test, X_fit, X_val, y_fit, y_val


def heatmap(axis, values, rows, columns, row_label, column_label, chosen, fmt, cmap="BuGn"):
    """Annotated grid of one validation measure, with the chosen cell outlined."""
    axis.grid(False)
    axis.imshow(values, cmap=cmap, aspect="auto")
    axis.set_xticks(range(len(columns)), [str(c) for c in columns])
    axis.set_yticks(range(len(rows)), [str(r) for r in rows])
    axis.set_xlabel(column_label)
    axis.set_ylabel(row_label)
    middle = (np.nanmax(values) + np.nanmin(values)) / 2
    for i in range(len(rows)):
        for j in range(len(columns)):
            axis.text(j, i, fmt(i, j), ha="center", va="center", fontsize=9.5,
                      color="white" if values[i, j] > middle else ps.INK)
    i, j = chosen
    axis.add_patch(ps.plt.Rectangle((j - 0.5, i - 0.5), 1, 1, fill=False,
                                    edgecolor=ps.ORANGE, linewidth=3))
    for spine in axis.spines.values():
        spine.set_visible(False)


# --------------------------------------------------------------------------
# Gradient boosting
# --------------------------------------------------------------------------


def run_gradient_boosting(X_train, X_test, y_train, y_test, X_fit, X_val, y_fit, y_val, part4):
    trees_axis = np.arange(1, GB_MAX_TREES + 1)
    val_loss, val_error, train_loss = {}, {}, {}
    for depth in GB_DEPTHS:
        for rate in GB_RATES:
            model = GradientBoostingClassifier(
                n_estimators=GB_MAX_TREES, learning_rate=rate, max_depth=depth,
                random_state=RANDOM_STATE).fit(X_fit, y_fit)
            val_probability = list(model.staged_predict_proba(X_val))
            val_loss[depth, rate] = np.array([log_loss(y_val, p) for p in val_probability])
            val_error[depth, rate] = np.array(
                [1 - accuracy_score(y_val, p[:, 1] >= 0.5) for p in val_probability])
            train_loss[depth, rate] = np.array(
                [log_loss(y_fit, p) for p in model.staged_predict_proba(X_fit)])
            print(f"    GB depth={depth} rate={rate}: best loss {val_loss[depth, rate].min():.4f} "
                  f"at {int(val_loss[depth, rate].argmin()) + 1} trees", flush=True)

    best_depth, best_rate = min(val_loss, key=lambda key: val_loss[key].min())
    best_trees = int(val_loss[best_depth, best_rate].argmin()) + 1

    folds = StratifiedKFold(n_splits=5, shuffle=True, random_state=RANDOM_STATE)
    chosen = {"n_estimators": best_trees, "learning_rate": best_rate, "max_depth": best_depth}
    cv = cross_val_score(GradientBoostingClassifier(random_state=RANDOM_STATE, **chosen),
                         X_train, y_train, cv=folds, scoring="accuracy")
    final = GradientBoostingClassifier(random_state=RANDOM_STATE, **chosen).fit(X_train, y_train)
    predictions = final.predict(X_test)
    probabilities = final.predict_proba(X_test)[:, 1]
    matrix = confusion_matrix(y_test, predictions)

    grid_loss = np.array([[val_loss[d, r].min() for r in GB_RATES] for d in GB_DEPTHS])
    grid_trees = np.array([[int(val_loss[d, r].argmin()) + 1 for r in GB_RATES] for d in GB_DEPTHS])
    grid_accuracy = np.array([[1 - val_error[d, r][grid_trees[i, j] - 1]
                               for j, r in enumerate(GB_RATES)] for i, d in enumerate(GB_DEPTHS)])
    # The deepest trees with the fastest learning rate show overfitting most clearly.
    overfit_depth, overfit_rate = max(GB_DEPTHS), max(GB_RATES)
    overfit = val_loss[overfit_depth, overfit_rate]

    adaboost = part4["adaboost"]
    accuracy = float(accuracy_score(y_test, predictions))
    results = {
        "learning_rates": GB_RATES,
        "depths": GB_DEPTHS,
        "max_trees": GB_MAX_TREES,
        "fit_rows": int(len(X_fit)),
        "validation_rows": int(len(X_val)),
        "n_features": int(X_train.shape[1]),
        "features": pretty(X_train.columns),
        "grid": [{"max_depth": d, "learning_rate": r,
                  "best_trees": int(grid_trees[i, j]),
                  "val_log_loss": round(float(grid_loss[i, j]), 4),
                  "val_accuracy": round(float(grid_accuracy[i, j]), 4)}
                 for i, d in enumerate(GB_DEPTHS) for j, r in enumerate(GB_RATES)],
        "chosen": {**chosen,
                   "val_log_loss": round(float(val_loss[best_depth, best_rate].min()), 4),
                   "val_accuracy": round(float(1 - val_error[best_depth, best_rate][best_trees - 1]), 4)},
        "overfit_example": {
            "learning_rate": overfit_rate, "max_depth": overfit_depth,
            "best_trees": int(overfit.argmin()) + 1,
            "best_val_log_loss": round(float(overfit.min()), 4),
            "final_val_log_loss": round(float(overfit[-1]), 4),
            "final_train_log_loss": round(float(train_loss[overfit_depth, overfit_rate][-1]), 4)},
        "cv_accuracy": round(float(cv.mean()), 4),
        "cv_std": round(float(cv.std()), 4),
        "accuracy": round(accuracy, 4),
        "train_accuracy": round(float(final.score(X_train, y_train)), 4),
        "roc_auc": round(float(roc_auc_score(y_test, probabilities)), 4),
        "confusion_matrix": matrix.tolist(),
        "adaboost_accuracy": adaboost["accuracy"],
        "gain_over_adaboost_points": round(100 * (accuracy - adaboost["accuracy"]), 2),
        "importance": {name: round(float(value), 4) for name, value in
                       sorted(zip(pretty(X_train.columns), final.feature_importances_),
                              key=lambda pair: -pair[1])},
    }

    palette = [ps.SAND, ps.PLUM, ps.TEAL, ps.ORANGE, ps.SLATE]

    # Validation error as trees are added, one line per learning rate.
    figure, axis = ps.new_axes(10.0, 5.4)
    for colour, rate in zip(palette, GB_RATES):
        curve = val_loss[best_depth, rate]
        axis.plot(trees_axis, curve, linewidth=2.1, color=colour, label=f"learning rate {rate}")
        axis.scatter([curve.argmin() + 1], [curve.min()], s=38, color=colour, zorder=4)
    axis.scatter([best_trees], [val_loss[best_depth, best_rate].min()], s=230, marker="*",
                 color=ps.INK, zorder=6, label=f"chosen: {best_trees} trees, rate {best_rate}")
    axis.set_xscale("log")
    low = min(val_loss[best_depth, r].min() for r in GB_RATES)
    axis.set_ylim(low - 0.004, min(0.70, low + 0.11))
    axis.legend(loc="lower left", fontsize=9.5)
    ps.finish(figure, axis, "gb-validation-error.png",
              f"Validation error as trees are added (tree depth {best_depth})",
              "Number of trees (log scale)", "Validation log loss (lower is better)")

    # The same view by tree depth, at the chosen learning rate.
    figure, axis = ps.new_axes(10.0, 5.4)
    for colour, depth in zip(palette, GB_DEPTHS):
        curve = val_loss[depth, best_rate]
        axis.plot(trees_axis, curve, linewidth=2.1, color=colour, label=f"tree depth {depth}")
        axis.scatter([curve.argmin() + 1], [curve.min()], s=38, color=colour, zorder=4)
    axis.set_xscale("log")
    low = min(val_loss[d, best_rate].min() for d in GB_DEPTHS)
    axis.set_ylim(low - 0.004, min(0.70, low + 0.11))
    axis.legend(loc="lower left", fontsize=9.5)
    ps.finish(figure, axis, "gb-validation-depth.png",
              f"Validation error by tree depth (learning rate {best_rate})",
              "Number of trees (log scale)", "Validation log loss (lower is better)")

    # Training against validation for the chosen settings and for a fast learner.
    figure, axes = ps.plt.subplots(1, 2, figsize=(12.6, 4.8), sharey=True)
    panels = [(axes[0], best_depth, best_rate, "Chosen settings"),
              (axes[1], overfit_depth, overfit_rate, "Deep trees, fast learning")]
    for axis, depth, rate, name in panels:
        axis.grid(alpha=0.16)
        axis.set_axisbelow(True)
        axis.spines[["top", "right"]].set_visible(False)
        axis.plot(trees_axis, train_loss[depth, rate], color=ps.ORANGE, linewidth=2.2,
                  label="Fitting rows")
        axis.plot(trees_axis, val_loss[depth, rate], color=ps.TEAL, linewidth=2.2,
                  label="Validation rows")
        stop = int(val_loss[depth, rate].argmin()) + 1
        axis.axvline(stop, color=ps.SLATE, linestyle="--", linewidth=1.2)
        axis.text(stop * 1.15, 1.12, f"validation best at {stop} trees", fontsize=9.5,
                  color=ps.SLATE, va="top")
        axis.set_xscale("log")
        axis.set_title(f"{name}: depth {depth}, rate {rate}", fontsize=12, fontweight="bold",
                       loc="left")
        axis.set_xlabel("Number of trees (log scale)")
        axis.legend(loc="lower left", fontsize=9.5)
    axes[0].set_ylabel("Log loss")
    axes[0].set_ylim(0, 1.15)
    ps.save(figure, "gb-overfitting.png")

    # Grid of the best validation result for every pair of settings.
    figure, axis = ps.new_axes(8.6, 4.8)
    heatmap(axis, -grid_loss, GB_DEPTHS, GB_RATES, "Tree depth", "Learning rate",
            (GB_DEPTHS.index(best_depth), GB_RATES.index(best_rate)),
            lambda i, j: f"{grid_loss[i, j]:.4f}\n{grid_trees[i, j]} trees")
    ps.finish(figure, axis, "gb-tuning-grid.png",
              "Lowest validation log loss for each depth and learning rate", "Learning rate",
              "Tree depth")

    figure, axis = ps.plt.subplots(figsize=(5.4, 4.6))
    plot_confusion(axis, matrix, "Gradient boosting", results["accuracy"])
    ps.save(figure, "gb-confusion-matrix.png")

    rows = [("AdaBoost (Part 4)", adaboost["accuracy"], adaboost["roc_auc"]),
            ("Gradient boosting", results["accuracy"], results["roc_auc"])]
    figure, axes = ps.plt.subplots(1, 2, figsize=(10.4, 3.8))
    for axis, index, title, scale in [(axes[0], 1, "Test accuracy (%)", 100),
                                      (axes[1], 2, "Area under the ROC curve", 1)]:
        axis.grid(alpha=0.16, axis="x")
        axis.set_axisbelow(True)
        axis.spines[["top", "right"]].set_visible(False)
        values = [row[index] * scale for row in rows]
        axis.barh([row[0] for row in rows], values, color=[ps.SAND, ps.TEAL], height=0.5)
        for position, value in enumerate(values):
            axis.text(value, position, f" {value:.1f}%" if scale == 100 else f" {value:.3f}",
                      va="center", fontsize=10.5)
        axis.set_xlim(min(values) * 0.94, max(values) * 1.03)
        axis.invert_yaxis()
        axis.set_title(title, fontsize=12, fontweight="bold", loc="left")
    ps.save(figure, "gb-vs-adaboost.png")
    return results


# --------------------------------------------------------------------------
# XGBoost
# --------------------------------------------------------------------------


def xgb_classifier(rounds, early_stopping, **settings):
    return xgb.XGBClassifier(
        n_estimators=rounds, early_stopping_rounds=XGB_PATIENCE if early_stopping else None,
        eval_metric=["error", "logloss"],   # the last one listed drives early stopping
        tree_method="hist", subsample=0.8, colsample_bytree=0.8,
        random_state=RANDOM_STATE, n_jobs=4, **settings)


def fit_with_early_stopping(X_fit, y_fit, X_val, y_val, **settings):
    model = xgb_classifier(XGB_MAX_ROUNDS, True, **settings)
    model.fit(X_fit, y_fit, eval_set=[(X_fit, y_fit), (X_val, y_val)], verbose=False)
    history = model.evals_result()
    best = model.best_iteration
    leaves = model.get_booster().trees_to_dataframe()
    leaves = leaves[leaves["Tree"] <= best]
    return {
        "model": model,
        "rounds": int(best) + 1,
        "stopped_at": len(history["validation_1"]["logloss"]),
        "val_log_loss": float(history["validation_1"]["logloss"][best]),
        "val_accuracy": float(1 - history["validation_1"]["error"][best]),
        "leaves_per_tree": float((leaves["Feature"] == "Leaf").sum() / (best + 1)),
        "history": history,
    }


def selection_score(run: dict) -> tuple:
    """Highest validation accuracy wins; a tie goes to the lower validation log loss."""
    return (round(run["val_accuracy"], 4), -run["val_log_loss"])


def run_xgboost(X_train, X_test, y_train, y_test, X_fit, X_val, y_fit, y_val):
    # Stage 1: tree depth and learning rate, with the default penalties.
    stage1 = {}
    for depth in XGB_DEPTHS:
        for rate in XGB_RATES:
            stage1[depth, rate] = fit_with_early_stopping(
                X_fit, y_fit, X_val, y_val, max_depth=depth, learning_rate=rate)
            run = stage1[depth, rate]
            print(f"    XGB depth={depth} rate={rate}: loss {run['val_log_loss']:.4f} "
                  f"acc {run['val_accuracy']:.4f} rounds {run['rounds']}", flush=True)
    best_depth, best_rate = max(stage1, key=lambda key: selection_score(stage1[key]))

    # Stage 2: the two penalties in the regularised objective.
    stage2 = {}
    for lam in XGB_LAMBDAS:
        for gamma in XGB_GAMMAS:
            stage2[lam, gamma] = fit_with_early_stopping(
                X_fit, y_fit, X_val, y_val, max_depth=best_depth, learning_rate=best_rate,
                reg_lambda=lam, gamma=gamma)
    best_lambda, best_gamma = max(stage2, key=lambda key: selection_score(stage2[key]))
    best = stage2[best_lambda, best_gamma]
    settings = {"max_depth": best_depth, "learning_rate": best_rate,
                "reg_lambda": best_lambda, "gamma": best_gamma}
    print(f"    XGB chosen {settings} rounds {best['rounds']}", flush=True)

    folds = StratifiedKFold(n_splits=5, shuffle=True, random_state=RANDOM_STATE)
    cv = cross_val_score(xgb_classifier(best["rounds"], False, **settings),
                         X_train, y_train, cv=folds, scoring="accuracy")
    # Final model: the chosen settings and the early-stopped number of rounds,
    # refitted on the whole training set, then scored once on the test set.
    final = xgb_classifier(best["rounds"], False, **settings).fit(X_train, y_train)
    predictions = final.predict(X_test)
    probabilities = final.predict_proba(X_test)[:, 1]
    matrix = confusion_matrix(y_test, predictions)
    accuracy = float(accuracy_score(y_test, predictions))

    # Total gain: the loss reduction from every split on a feature, added up.
    gain = final.get_booster().get_score(importance_type="total_gain")
    total_gain = sum(gain.values())
    importance = {SHORT.get(name, name): value / total_gain for name, value in gain.items()}
    importance = dict(sorted(importance.items(), key=lambda pair: -pair[1]))

    def grid(runs, rows, columns, field):
        return np.array([[runs[r, c][field] for c in columns] for r in rows])

    results = {
        "depths": XGB_DEPTHS, "learning_rates": XGB_RATES,
        "lambdas": XGB_LAMBDAS, "gammas": XGB_GAMMAS,
        "max_rounds": XGB_MAX_ROUNDS, "patience": XGB_PATIENCE,
        "fit_rows": int(len(X_fit)), "validation_rows": int(len(X_val)),
        "n_features": int(X_train.shape[1]),
        "stage1": [{"max_depth": d, "learning_rate": r, "rounds": stage1[d, r]["rounds"],
                    "val_log_loss": round(stage1[d, r]["val_log_loss"], 4),
                    "val_accuracy": round(stage1[d, r]["val_accuracy"], 4)}
                   for d in XGB_DEPTHS for r in XGB_RATES],
        "stage2": [{"reg_lambda": l, "gamma": g, "rounds": stage2[l, g]["rounds"],
                    "val_log_loss": round(stage2[l, g]["val_log_loss"], 4),
                    "val_accuracy": round(stage2[l, g]["val_accuracy"], 4),
                    "leaves_per_tree": round(stage2[l, g]["leaves_per_tree"], 2)}
                   for l in XGB_LAMBDAS for g in XGB_GAMMAS],
        "stage1_accuracy_range": [round(float(grid(stage1, XGB_DEPTHS, XGB_RATES, "val_accuracy").min()), 4),
                                  round(float(grid(stage1, XGB_DEPTHS, XGB_RATES, "val_accuracy").max()), 4)],
        "chosen": {**settings, "rounds": best["rounds"], "stopped_at": best["stopped_at"],
                   "val_log_loss": round(best["val_log_loss"], 4),
                   "val_accuracy": round(best["val_accuracy"], 4),
                   "leaves_per_tree": round(best["leaves_per_tree"], 2)},
        "leaves_no_gamma": round(stage2[best_lambda, XGB_GAMMAS[0]]["leaves_per_tree"], 2),
        "leaves_max_gamma": round(stage2[best_lambda, XGB_GAMMAS[-1]]["leaves_per_tree"], 2),
        "cv_accuracy": round(float(cv.mean()), 4),
        "cv_std": round(float(cv.std()), 4),
        "accuracy": round(accuracy, 4),
        "train_accuracy": round(float(final.score(X_train, y_train)), 4),
        "roc_auc": round(float(roc_auc_score(y_test, probabilities)), 4),
        "confusion_matrix": matrix.tolist(),
        "importance": {name: round(float(value), 4) for name, value in importance.items()},
    }

    # Early stopping on the chosen model.
    history = best["history"]
    rounds_axis = np.arange(1, best["stopped_at"] + 1)
    figure, axes = ps.plt.subplots(1, 2, figsize=(12.6, 4.8))
    for axis in axes:
        axis.grid(alpha=0.16)
        axis.set_axisbelow(True)
        axis.spines[["top", "right"]].set_visible(False)
        axis.axvline(best["rounds"], color=ps.SLATE, linestyle="--", linewidth=1.3)
        axis.axvspan(best["rounds"], best["stopped_at"], color=ps.SAND, alpha=0.22)
        axis.set_xlabel("Boosting round")
    axes[0].plot(rounds_axis, history["validation_0"]["logloss"], color=ps.ORANGE, linewidth=2.2,
                 label="Fitting rows")
    axes[0].plot(rounds_axis, history["validation_1"]["logloss"], color=ps.TEAL, linewidth=2.2,
                 label="Validation rows")
    axes[0].set_ylabel("Log loss")
    axes[0].set_title(f"Loss: best at round {best['rounds']}, stopped at {best['stopped_at']}",
                      fontsize=12, fontweight="bold", loc="left")
    axes[0].legend(loc="upper right", fontsize=9.5)
    axes[1].plot(rounds_axis, 100 * (1 - np.array(history["validation_0"]["error"])),
                 color=ps.ORANGE, linewidth=2.0, label="Fitting rows")
    axes[1].plot(rounds_axis, 100 * (1 - np.array(history["validation_1"]["error"])),
                 color=ps.TEAL, linewidth=2.0, label="Validation rows")
    axes[1].set_ylabel("Accuracy (%)")
    axes[1].set_title(f"Accuracy: {XGB_PATIENCE} rounds with no gain, then stop",
                      fontsize=12, fontweight="bold", loc="left")
    axes[1].legend(loc="lower right", fontsize=9.5)
    ps.save(figure, "xgb-early-stopping.png")

    # Validation accuracy across depth and learning rate.
    accuracy1 = grid(stage1, XGB_DEPTHS, XGB_RATES, "val_accuracy")
    rounds1 = grid(stage1, XGB_DEPTHS, XGB_RATES, "rounds")
    figure, axis = ps.new_axes(8.8, 5.2)
    heatmap(axis, accuracy1, XGB_DEPTHS, XGB_RATES, "Tree depth", "Learning rate",
            (XGB_DEPTHS.index(best_depth), XGB_RATES.index(best_rate)),
            lambda i, j: f"{100 * accuracy1[i, j]:.1f}%\n{int(rounds1[i, j])} rounds")
    ps.finish(figure, axis, "xgb-tuning-depth-rate.png",
              "Validation accuracy by tree depth and learning rate", "Learning rate", "Tree depth")

    # Validation accuracy across the two penalties.
    accuracy2 = grid(stage2, XGB_LAMBDAS, XGB_GAMMAS, "val_accuracy")
    leaves2 = grid(stage2, XGB_LAMBDAS, XGB_GAMMAS, "leaves_per_tree")
    figure, axis = ps.new_axes(9.2, 5.2)
    heatmap(axis, accuracy2, XGB_LAMBDAS, XGB_GAMMAS, "lambda (penalty on leaf weights)",
            "gamma (penalty per leaf)",
            (XGB_LAMBDAS.index(best_lambda), XGB_GAMMAS.index(best_gamma)),
            lambda i, j: f"{100 * accuracy2[i, j]:.1f}%\n{leaves2[i, j]:.1f} leaves")
    ps.finish(figure, axis, "xgb-tuning-regularisation.png",
              "Validation accuracy by the two penalties (with average leaves per tree)",
              "gamma (penalty per leaf)", "lambda (penalty on leaf weights)")

    # Feature importance by gain.
    series = pd.Series(importance).sort_values()
    series = series[series > 0.004]
    figure, axis = ps.new_axes(9.2, 5.6)
    axis.barh(series.index, 100 * series.values, color=ps.TEAL, height=0.65)
    for position, value in enumerate(100 * series.values):
        axis.text(value + 0.3, position, f"{value:.1f}%", va="center", fontsize=9.5)
    axis.set_xlim(0, 100 * series.max() * 1.18)
    ps.finish(figure, axis, "xgb-feature-importance.png",
              "XGBoost feature importance: share of total gain",
              "Share of the loss reduction contributed by splits on this input (%)", "")

    figure, axis = ps.plt.subplots(figsize=(5.4, 4.6))
    plot_confusion(axis, matrix, "XGBoost", results["accuracy"])
    ps.save(figure, "xgb-confusion-matrix.png")
    return results


# --------------------------------------------------------------------------
# Every supervised classifier on the same test set
# --------------------------------------------------------------------------


def final_comparison(part3, part4, gradient, xgboost_results, test_rows):
    rows = []

    def add(model, family, part, result):
        matrix = np.array(result["confusion_matrix"])
        rows.append({"model": model, "family": family, "part": part,
                     "accuracy": result["accuracy"], "roc_auc": result["roc_auc"],
                     "correct": int(matrix[0, 0] + matrix[1, 1]),
                     "chased_recall": round(float(matrix[0, 0] / matrix[0].sum()), 4),
                     "defended_recall": round(float(matrix[1, 1] / matrix[1].sum()), 4)})

    for name, result in part3["naive_bayes"].items():
        add(name.replace(" NB", " Naive Bayes"), "Naive Bayes", 3, result)
    for name, result in part3["decision_trees"].items():
        add("Decision tree " + name.split(" - ")[0].split()[-1] + " (" + name.split(" - ")[1] + ")",
            "Decision tree", 3, result)
    add("Logistic regression", "Logistic regression", 4, part4["logistic"])
    add("AdaBoost", "AdaBoost", 4, part4["adaboost"])
    add("Gradient boosting", "Gradient boosting", 5, gradient)
    add("XGBoost", "XGBoost", 5, xgboost_results)
    rows.sort(key=lambda row: (-row["accuracy"], -row["roc_auc"]))

    figure, axis = ps.new_axes(10.0, 6.0)
    ordered = rows[::-1]
    colours = {3: ps.SAND, 4: ps.PLUM, 5: ps.TEAL}
    axis.barh([row["model"] for row in ordered], [100 * row["accuracy"] for row in ordered],
              color=[colours[row["part"]] for row in ordered], height=0.62)
    for position, row in enumerate(ordered):
        axis.text(100 * row["accuracy"] + 0.15, position, f"{100 * row['accuracy']:.1f}%",
                  va="center", fontsize=10)
    axis.axvline(100 * part3["majority_class_baseline"], color=ps.INK, linestyle="--", linewidth=1.2)
    axis.set_xlim(45, 100 * rows[0]["accuracy"] + 4)
    handles = [ps.plt.Rectangle((0, 0), 1, 1, color=colours[p]) for p in (3, 4, 5)]
    handles.append(ps.plt.Line2D([0], [0], color=ps.INK, linestyle="--"))
    axis.legend(handles, ["Part 3 models", "Part 4 models", "Part 5 models", "Majority-class baseline"],
                loc="upper center", bbox_to_anchor=(0.42, -0.13), ncols=4, fontsize=9.5)
    ps.finish(figure, axis, "final-model-comparison.png",
              f"Every supervised classifier on the same {test_rows:,} test matches",
              "Test accuracy (%)", "")
    return rows


def main() -> None:
    clean, train, test = load_inputs()
    part3 = json.loads((OUTPUT_DIR / "supervised-results.json").read_text(encoding="utf-8"))
    part4 = json.loads((OUTPUT_DIR / "regression-adaboost-results.json").read_text(encoding="utf-8"))
    prepared = prepare(clean, train, test)
    X_train, X_test = prepared[0], prepared[1]
    print(f"  train {len(X_train)} (fit {len(prepared[4])} + validation {len(prepared[5])})  "
          f"test {len(X_test)}", flush=True)

    print("  Gradient boosting", flush=True)
    gradient = run_gradient_boosting(*prepared, part4)
    print(f"    chosen {gradient['chosen']}  test accuracy={gradient['accuracy']}", flush=True)

    print("  XGBoost", flush=True)
    xgboost_results = run_xgboost(*prepared)
    print(f"    test accuracy={xgboost_results['accuracy']}", flush=True)

    comparison = final_comparison(part3, part4, gradient, xgboost_results, len(X_test))
    results = {
        "train_rows": int(len(X_train)),
        "test_rows": int(len(X_test)),
        "overlapping_rows": 0,
        "majority_class_baseline": part3["majority_class_baseline"],
        "xgboost_version": xgb.__version__,
        "gradient_boosting": gradient,
        "xgboost": xgboost_results,
        "comparison": comparison,
    }
    with open(OUTPUT_DIR / "gradient-xgboost-results.json", "w", encoding="utf-8") as handle:
        json.dump(results, handle, indent=2)
    print("  best: " + comparison[0]["model"] + f" {comparison[0]['accuracy']}", flush=True)


if __name__ == "__main__":
    main()
