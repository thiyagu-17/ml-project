import { useEffect, useState } from 'react'
import './App.css'
import batterPhoto from './assets/batter-walking.png'
import trophyPhoto from './assets/trophy-celebration.jpg'
import { aboutMe, conclusionParagraphs, introParagraphs, introSources, questionAnswers } from './content'

const tabs = [
  'Introduction', 'DataPrep_EDA', 'Clustering', 'PCA', 'NaiveBayes', 'DecTrees',
  'Regression', 'AdaBoost', 'GradientBoosting', 'XGBoost',
  'Conclusions', 'About Me',
]

// Each tab has its own address (for example #Clustering), so a tab can be
// linked to directly, bookmarked, and survives a page refresh.
const tabHref = (tab) => `#${encodeURIComponent(tab)}`
const tabFromHash = () => {
  const name = decodeURIComponent(window.location.hash.slice(1))
  return tabs.includes(name) ? name : 'Introduction'
}

const assetUrl = (path) => `${import.meta.env.BASE_URL}${path}`
const figureUrl = (name) => assetUrl(`analysis/${name}`)
const dataUrl = (name) => assetUrl(`data/${name}`)
const codeUrl = (name) => assetUrl(`analysis/${name}`)

const percent = (value, digits = 1) =>
  value === undefined || value === null ? '—' : `${(value * 100).toFixed(digits)}%`

function Figure({ name, alt, caption, wide = false }) {
  return (
    <figure className={wide ? 'figure-card wide-figure' : 'figure-card'}>
      <a href={figureUrl(name)} target="_blank" rel="noreferrer">
        <img src={figureUrl(name)} alt={alt} loading="lazy" />
      </a>
      <figcaption>{caption}</figcaption>
    </figure>
  )
}

function CodeLinks({ items }) {
  return (
    <div className="data-action-row">
      {items.map((item) => (
        <a key={item.file} className="code-download" href={codeUrl(item.file)} download>
          {item.label}
        </a>
      ))}
    </div>
  )
}

function DataLinks({ items }) {
  return (
    <div className="data-action-row">
      {items.map((item) => (
        <a key={item.href} href={item.href} target="_blank" rel="noreferrer"
           download={item.download ? '' : undefined}>
          {item.label}
        </a>
      ))}
    </div>
  )
}

// --------------------------------------------------------------------------

// Captions that quote a number take it from eda-summary.json, so they stay
// correct whenever the pipeline is re-run.
const edaFigures = (eda) => [
  {
    name: 'missing-values.png',
    alt: 'Bar chart comparing empty cells per column in the raw and cleaned files',
    caption: 'Figure 1: The eight columns that carried the most empty cells in the raw file, with the cleaned file marked at zero. Every gap was either filled from another field or removed with the row, so the cleaned file contains no missing values at all.',
  },
  {
    name: 'runs-distribution.png',
    alt: 'Overlaid histograms of first-innings totals for the fifty-over and twenty-over game',
    caption: `Figure 2: First-innings totals form two clearly separated peaks, one for each format. The fifty-over median sits at ${eda.median_runs.ODI} runs against ${eda.median_runs.T20} for the twenty-over game, which is close to the ratio of overs available.`,
  },
  {
    name: 'run-rate-by-format.png',
    alt: 'Box plots of first-innings run rate split by format and by gender',
    caption: `Figure 3: Scoring rate rises sharply as the format shortens, from about ${eda.mean_run_rate.ODI.toFixed(1)} runs per over to about ${eda.mean_run_rate.T20.toFixed(1)}. The spread within each group is wide, which shows that format sets the general level but conditions and opposition still move individual matches a long way.`,
  },
  {
    name: 'runs-vs-overs.png',
    alt: 'Scatter plot of first-innings runs against overs faced with constant run-rate reference lines',
    caption: 'Figure 4: Plotting runs against overs faced separates the two formats into distinct bands, with diagonal guides marking constant scoring rates. The vertical stacks at twenty and fifty overs are innings that used the full allocation without being bowled out.',
  },
  {
    name: 'wickets-distribution.png',
    alt: 'Grouped bar chart of wickets lost in the first innings by format',
    caption: 'Figure 5: Twenty-over innings far more often close with wickets still in hand, because the clock rather than the bowling usually ends them. Fifty-over innings cluster toward the right of the chart, where sides are bowled out or nearly so.',
  },
  {
    name: 'correlation-heatmap.png',
    alt: 'Correlation matrix of the eleven numeric match features',
    caption: `Figure 6: Run rate moves strongly with boundary share and strongly against dot-ball share, which is expected because those three describe the same scoring behaviour from different angles. Powerplay runs are only moderately related to the final total, at about ${eda.powerplay_correlation.toFixed(2)}, which is examined in Figure 10.`,
  },
  {
    name: 'matches-per-year.png',
    alt: 'Stacked bar chart of matches per year by format',
    caption: `Figure 7: The volume of recorded international cricket grows steadily, and from ${eda.t20_majority_since} onward the twenty-over game outnumbers the fifty-over game every year. The final year is partial because the archive was downloaded mid-season.`,
  },
  {
    name: 'scoring-trend.png',
    alt: 'Line chart of mean first-innings run rate per year for both formats with error bands',
    caption: 'Figure 8: The average scoring rate has risen slowly in the fifty-over game and shows no steady trend in the twenty-over game, with shaded bands showing the uncertainty in each yearly average. The twenty-over line is far more volatile because fewer matches and shorter innings make each year’s mean less stable.',
  },
  {
    name: 'boundary-and-dots.png',
    alt: 'Two histograms comparing boundary share and dot-ball share across formats',
    caption: 'Figure 9: Roughly half of a twenty-over total arrives in fours and sixes against about 42 percent in the fifty-over game. The dot-ball panel mirrors this, with the longer format accepting far more deliveries that yield nothing.',
  },
  {
    name: 'powerplay-vs-total.png',
    alt: 'Scatter plot of powerplay runs against the final first-innings total with fitted lines',
    caption: `Figure 10: Powerplay runs and the final total rise together, with a correlation of ${eda.powerplay_correlation_by_format.ODI.toFixed(2)} in the fifty-over game and ${eda.powerplay_correlation_by_format.T20.toFixed(2)} in the twenty-over game. The wide vertical scatter at every powerplay score shows that many fast starts were not converted and many slow starts recovered.`,
  },
  {
    name: 'toss-and-result.png',
    alt: 'Two bar charts showing toss outcomes and the balance of defended and chased totals',
    caption: `Figure 11: Captains who won the toss went on to win ${percent(eda.toss_decision_win_rate.bat)} of matches when they chose to bat and ${percent(eda.toss_decision_win_rate.field)} when they chose to field, both close to half. The right-hand panel shows that totals are defended and chased at close to even rates in both formats.`,
  },
  {
    name: 'top-venues.png',
    alt: 'Horizontal bar chart of the fifteen most used venues',
    caption: 'Figure 12: A small group of grounds hosts a disproportionate share of the fixtures, led by neutral and tournament venues. Name variants such as the two spellings of one Dhaka ground were merged during cleaning before this chart was drawn.',
  },
  {
    name: 'top-teams.png',
    alt: 'Horizontal bar chart of the fifteen teams appearing most often',
    caption: `Figure 13: The established full-member nations dominate the fixture list by a wide margin. The long tail of associate nations beyond these fifteen is the main reason the dataset contains ${eda.teams} distinct teams.`,
  },
  {
    name: 'weather-vs-scoring.png',
    alt: 'Line chart of mean run rate against bands of match-day maximum temperature',
    caption: 'Figure 14: Scoring rate against the match-day maximum temperature collected from the weather API. The fifty-over line is almost flat and the twenty-over line moves up and down with no steady direction, which argues against heat being a major driver of scoring.',
  },
  {
    name: 'clean-sample-table.png',
    alt: 'Table image showing seven rows of the cleaned match dataset',
    caption: `Figure 15: Seven rows of the finished analysis table, showing the derived scoring measures and the result label beside the original match details. Every column in this file is populated for all ${eda.clean_rows.toLocaleString()} rows.`,
  },
]

// --------------------------------------------------------------------------

function App() {
  const [activeTab, setActiveTab] = useState(tabFromHash)

  useEffect(() => {
    const onHashChange = () => setActiveTab(tabFromHash())
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  // Start every tab at the top rather than at the previous tab's scroll depth.
  useEffect(() => { window.scrollTo(0, 0) }, [activeTab])

  const [eda, setEda] = useState(null)
  const [unsupervised, setUnsupervised] = useState(null)
  const [supervised, setSupervised] = useState(null)
  const [part4, setPart4] = useState(null)
  const [part5, setPart5] = useState(null)
  const [reportError, setReportError] = useState('')

  useEffect(() => {
    let cancelled = false
    const load = (file) =>
      fetch(figureUrl(file)).then((response) => {
        if (!response.ok) throw new Error(`${file} returned ${response.status}`)
        return response.json()
      })

    Promise.all([
      load('eda-summary.json'),
      load('clustering-pca-results.json'),
      load('supervised-results.json'),
      load('regression-adaboost-results.json'),
      load('gradient-xgboost-results.json'),
    ])
      .then(([edaData, unsupervisedData, supervisedData, part4Data, part5Data]) => {
        if (cancelled) return
        setEda(edaData)
        setUnsupervised(unsupervisedData)
        setSupervised(supervisedData)
        setPart4(part4Data)
        setPart5(part5Data)
      })
      .catch(() => {
        if (!cancelled) setReportError('The computed results could not be loaded.')
      })

    return () => { cancelled = true }
  }, [])

  const pending = (label) => <p role="status">{reportError || `Loading ${label}.`}</p>

  // ------------------------------------------------------------------ intro

  const renderIntroduction = () => (
    <section className="content-panel">
      <header className="assignment-heading">
        <span className="eyebrow">The topic</span>
        <h2>Setting a target and chasing it down</h2>
        <p>What decides a cricket match, and how much of it is settled before play begins.</p>
      </header>

      <div className="text-block">
        {introParagraphs.slice(0, 2).map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
      </div>

      <div className="intro-gallery">
        <figure className="intro-figure">
          <img src={batterPhoto} alt="A batter in helmet and pads walking on a cricket field" />
          <figcaption>
            A batter faces every delivery alone, judging length and line in under half a second.
            The accumulation of those individual judgements across an innings is what produces a total.
          </figcaption>
        </figure>
        <figure className="intro-figure">
          <img src={trophyPhoto} alt="A cricket team celebrating with a trophy amid confetti after winning a final" />
          <figcaption>
            A side celebrates winning the final of a world tournament. Finals like this are remembered for single moments,
            but the result is built from every over of both innings.
          </figcaption>
        </figure>
      </div>

      <div className="text-block">
        {introParagraphs.slice(2).map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
      </div>

      <div className="model-section-block sources-block">
        <h4>Sources</h4>
        <ol>
          {introSources.map((source) => (
            <li key={source.url}>
              {source.text}{' '}
              <a href={source.url} target="_blank" rel="noreferrer">{source.label}</a>
            </li>
          ))}
        </ol>
      </div>

      <div className="questions-box">
        <h3>Q&amp;A</h3>
        <p className="qa-lead">
          The ten questions this project set out to answer, each with what the record of completed
          matches showed. Two of them, on whether scoring has become faster and on the single most
          important piece of information, changed shape once the evidence was in, and their
          answers say how.
        </p>
        <ol className="qa-list">
          {questionAnswers.map((item) => (
            <li key={item.question}>
              <strong>{item.question}</strong>
              <span>{item.answer}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )

  // -------------------------------------------------------------- data prep

  const renderDataPrep = () => (
    <section className="content-panel assignment-panel">
      <header className="assignment-heading">
        <span className="eyebrow">Gathering, cleaning, exploring</span>
        <h2>Data Preparation and Exploratory Analysis</h2>
        <p>Where the data came from, what was wrong with it, and what it looks like once repaired.</p>
      </header>

      <section className="assignment-section">
        <h3>Why this data, and where it came from</h3>
        <p>
          The questions on the Introduction tab are about what actually happens across many
          completed matches, so a handful of memorable games would not answer them. Three sources
          were combined: a bulk archive of ball-by-ball scorecards that supplies the match record
          itself, a live REST API that supplies currently running fixtures, and a second REST API
          that supplies the weather at each host city on the day of the match. The first provides
          the volume and the outcome labels, the second shows the same measurements being taken on
          live matches, and the third tests whether conditions explain any of the scoring.
        </p>

        {eda ? (
          <div className="summary-grid">
            <div className="summary-card"><span>Matches after cleaning</span><strong>{eda.clean_rows.toLocaleString()}</strong></div>
            <div className="summary-card"><span>Seasons covered</span><strong>{eda.date_range[0].slice(0, 4)}{'–'}{eda.date_range[1].slice(0, 4)}</strong></div>
            <div className="summary-card"><span>Venues / teams</span><strong>{eda.venues} / {eda.teams}</strong></div>
          </div>
        ) : pending('the dataset summary')}

        <div className="source-grid">
          <div className="source-card">
            <span className="source-type">Bulk download</span>
            <h3>Cricsheet ball-by-ball archives</h3>
            <p>
              Every delivery of 6,872 one-day and twenty-over internationals, published as one
              scorecard file and one metadata file per match. These archives are the raw source
              behind every number on this site.
            </p>
            <DataLinks items={[
              { href: 'https://cricsheet.org/downloads/', label: 'Cricsheet downloads page' },
              { href: 'https://cricsheet.org/downloads/odis_male_csv2.zip', label: 'Raw: ODI (men)' },
              { href: 'https://cricsheet.org/downloads/odis_female_csv2.zip', label: 'Raw: ODI (women)' },
              { href: 'https://cricsheet.org/downloads/t20s_male_csv2.zip', label: 'Raw: T20 (men)' },
            ]} />
          </div>

          <div className="source-card">
            <span className="source-type">REST API</span>
            <h3>CricAPI current matches</h3>
            <p>
              Returns the fixtures in progress at the moment of the request, with live scores and
              venue details. Access requires a free key, which is read from an environment
              variable and never stored in the repository.
            </p>
            <p>
              The raw response is saved one row per innings. Cleaning keeps only one-day and
              twenty-over innings (taking the format from the match name when the API leaves it
              blank), converts overs from cricket notation into balls (18.4 overs is 18 overs and
              4 balls, so 112 balls), repairs batting-team names that the API returns in lower
              case or as both teams joined together, and computes a true run rate for each innings.
            </p>
            <div className="api-box">
              <h3>Endpoint and example request</h3>
              <p><code>GET https://api.cricapi.com/v1/currentMatches?apikey=&lt;KEY&gt;&amp;offset=0</code></p>
              <p className="api-note">
                Returns JSON with a <em>data</em> array, in which each element carries
                {' '}<em>name</em>, <em>venue</em>, <em>teams</em>, <em>matchType</em> and a
                {' '}<em>score</em> array holding one entry per innings.
              </p>
            </div>
            <DataLinks items={[
              { href: dataUrl('cricapi-current-snapshot.csv'), label: 'Raw snapshot returned by this endpoint', download: true },
              { href: dataUrl('cricapi-current-clean.csv'), label: 'Cleaned snapshot', download: true },
            ]} />
          </div>

          <div className="source-card">
            <span className="source-type">REST API</span>
            <h3>Open-Meteo archive and geocoding</h3>
            <p>
              Supplies the maximum temperature, minimum temperature and rainfall recorded on each
              match date at the busiest host cities, meaning every city with at least 38 matches
              in the cleaned data
              {eda?.weather_cities ? ` (${eda.weather_cities} cities, ${eda.weather_rows.toLocaleString()} match days)` : ''}.
              No key is required, so this part of the pipeline can be reproduced by anyone. A few
              city names are shared with larger places elsewhere, such as Hamilton in New Zealand
              and Hamilton in Canada, so their coordinates are fixed by hand in the code.
            </p>
            <div className="api-box">
              <h3>Endpoints and example requests</h3>
              <p><code>GET https://geocoding-api.open-meteo.com/v1/search?name=Mumbai&amp;count=1</code></p>
              <p><code>GET https://archive-api.open-meteo.com/v1/archive?latitude=19.07&amp;longitude=72.87&amp;start_date=2015-01-01&amp;end_date=2015-12-31&amp;daily=temperature_2m_max,precipitation_sum&amp;timezone=UTC</code></p>
              <p className="api-note">
                The city name is resolved to coordinates first, then one archive request covers
                that city&apos;s full date range and only match days are kept.
              </p>
            </div>
            <DataLinks items={[
              { href: dataUrl('venue-weather.csv'), label: 'Weather joined to match days', download: true },
            ]} />
          </div>
        </div>
      </section>

      <section className="assignment-section">
        <h3>What the raw data looked like, and what cleaning changed</h3>
        <p>
          The archives arrive as two files per match rather than as a table, so the first step
          flattens them into one row per fixture by summing each innings from its deliveries. That
          flattened file is the raw data shown below, and it is genuinely untidy: it carries
          {eda ? ` ${eda.raw_missing_cells.toLocaleString()} ` : ' '}
          empty cells, abandoned fixtures with no winner, rain-shortened innings, matches decided
          by a revised target, and the same ground recorded under two different names.
        </p>

        <div className="raw-clean-grid">
          <Figure
            name="raw-sample-table.png"
            alt="Table image of seven raw rows with missing values marked"
            caption="Figure A: Seven rows of the flattened raw file, with empty cells marked. The gaps in the city, winning-margin and method columns are typical of what the cleaning rules below had to resolve."
            wide
          />
          <Figure
            name="clean-sample-table.png"
            alt="Table image of seven cleaned rows with no missing values"
            caption="Figure B: The same table after cleaning, with derived scoring measures and the result label added. No cell in this file is empty."
            wide
          />
        </div>

        <div className="model-section-block">
          <h4>Cleaning rules applied, in order</h4>
          <ol>
            <li>Text columns trimmed; known team-name aliases such as <em>USA</em> and <em>UAE</em> resolved to one spelling each.</li>
            <li>
              Venue names collapsed where one spelling is a prefix of another
              {eda
                ? `, which merged ${eda.venue_spellings_merged} spelling variants and reduced the distinct venue names from ${eda.raw_venues} to ${eda.venues_after_merge}; after the row removals below, ${eda.venues} venues remain.`
                : '.'}
            </li>
            <li>Dates parsed to a single format; any row with an unrecoverable date removed.</li>
            <li>All score columns coerced to numbers, with non-numeric entries treated as missing rather than silently set to zero.</li>
            <li>Abandoned matches, ties and matches decided by a revised rain target removed, because a first-innings total cannot be compared against a target that was later changed.</li>
            <li>Structurally impossible rows removed: negative runs, more than ten wickets, or a missing batting side.</li>
            <li>
              First innings that lasted less than 60 percent of their scheduled overs removed, so
              that every total is compared with full-length innings. Most of these were
              interrupted fragments, but
              {eda?.bowled_out_short_innings_removed
                ? ` ${eda.bowled_out_short_innings_removed} `
                : ' some '}
              were innings that ended early because the side was bowled out. Those are genuine
              results, almost all chased down easily, so the cleaned data slightly
              under-represents one-sided matches.
            </li>
            <li>Duplicate fixtures removed, both by match identifier and by the combination of date, teams and first-innings score.</li>
            <li>Remaining optional text fields filled from a defensible source: city taken from the venue string, absent awards recorded as <em>Not awarded</em>.</li>
            <li>Derived measures added: run rate, powerplay run rate, boundary share, dot-ball share, extras share, and the result label.</li>
            <li>Division artefacts from step 10 removed, and all share columns constrained to lie between 0 and 1.</li>
          </ol>
        </div>

        {eda ? (
          <div className="metric-strip">
            <div><span>Raw rows</span><strong>{eda.raw_rows.toLocaleString()}</strong></div>
            <div><span>Rows removed</span><strong>{eda.rows_removed.toLocaleString()} ({percent(eda.rows_removed / eda.raw_rows)})</strong></div>
            <div><span>Empty cells remaining</span><strong>{eda.clean_missing_cells}</strong></div>
          </div>
        ) : null}

        <div className="model-section-block">
          <h4>Known limits of the cleaned data</h4>
          <ol>
            <li>Women&apos;s twenty-over internationals are not included, because only the men&apos;s twenty-over archive was downloaded. All women&apos;s matches in the data are fifty-over matches.</li>
            <li>Matches decided by a revised rain target were removed where the archive records one, but a small number of shortened matches carry no such record and remain; one of them is labelled as chased although the chasing side finished with fewer runs.</li>
            <li>Where the archive gives no city, the city was taken from the ground&apos;s name using a fixed list in the code, for example Harare Sports Club to Harare.</li>
            <li>Weather was collected only for the busiest host cities, so about half of the matches have a weather reading; two city names could not be located by the weather service and were skipped.</li>
          </ol>
        </div>

        <h3>All data files</h3>
        <DataLinks items={[
          { href: dataUrl('cricsheet-matches-raw.csv'), label: 'Raw flattened matches (CSV)', download: true },
          { href: dataUrl('cricsheet-matches-clean.csv'), label: 'Cleaned matches (CSV)', download: true },
          { href: dataUrl('cricapi-current-snapshot.csv'), label: 'CricAPI raw snapshot (CSV)', download: true },
          { href: dataUrl('cricapi-current-clean.csv'), label: 'CricAPI cleaned snapshot (CSV)', download: true },
          { href: dataUrl('venue-weather.csv'), label: 'Venue weather (CSV)', download: true },
          { href: dataUrl('dataset-summary.json'), label: 'Dataset summary (JSON)', download: true },
        ]} />
      </section>

      <section className="assignment-section">
        <h3>Code</h3>
        <p>
          Written in Python. The pipeline uses <em>requests</em> for both APIs and the archive
          download, <em>pandas</em> and <em>NumPy</em> for flattening and cleaning, and
          <em> Matplotlib</em> for every figure. The first script below gathers and cleans; the
          second produces the fifteen exploratory figures on this tab.
        </p>
        <CodeLinks items={[
          { file: 'build_dataset.py', label: 'build_dataset.py — gather and clean' },
          { file: 'eda_cricket.py', label: 'eda_cricket.py — exploratory figures' },
          { file: 'plot_style.py', label: 'plot_style.py — shared figure styling' },
        ]} />
      </section>

      <section className="assignment-section">
        <h3>Exploring the data</h3>
        <p>
          Fifteen figures follow. They move from the condition of the data itself, through the
          distributions of the main measurements, to the relationships that later tabs model
          directly. Each thumbnail opens at full size.
        </p>
        <div className="analysis-figure-grid">
          {eda
            ? edaFigures(eda).map((figure) => <Figure key={figure.name} {...figure} />)
            : pending('the exploratory figures')}
        </div>
      </section>

      <section className="assignment-section">
        <h3>What exploration already shows</h3>
        <p>
          Three results are visible before any model is fitted. The toss appears to be worth
          almost nothing: the captain who won it went on to win the match
          {eda ? ` ${percent(eda.toss_winner_win_rate)} ` : ' '}
          of the time
          {eda
            ? `, winning ${percent(eda.toss_decision_win_rate.bat)} after choosing to bat and ${percent(eda.toss_decision_win_rate.field)} after choosing to field.`
            : '.'}
          {' '}Format is the dominant structure in the data, separating totals, scoring rates,
          boundary shares and dot-ball shares into two distinct populations. The powerplay is
          a useful but incomplete guide to the final total: within a format the two are
          correlated at
          {eda ? ` ${eda.powerplay_correlation_by_format.ODI} for fifty-over matches and ${eda.powerplay_correlation_by_format.T20} for twenty-over matches` : ' moderate levels'},
          which leaves much of the total undecided when the powerplay ends. These observations set up the grouping
          work on the Clustering tab and the prediction work on the supervised tabs.
        </p>
      </section>
    </section>
  )

  // ------------------------------------------------------------- clustering

  const renderClustering = () => {
    const results = unsupervised
    return (
      <section className="content-panel assignment-panel">
        <header className="assignment-heading">
          <span className="eyebrow">Unsupervised learning</span>
          <h2>Clustering</h2>
          <p>Letting the matches group themselves, without being told what a format is.</p>
        </header>

        <section className="assignment-section">
          <h3>Overview</h3>
          <p>
            Clustering sorts observations into groups by similarity alone, with no answer key
            supplied. It answers a different kind of question from prediction: not
            <em> what will happen</em>, but <em>are these things alike</em>. Two families of
            method are used here. <strong>Partitional</strong> clustering, of which k-means is the
            standard example, requires the number of groups to be fixed in advance; it places k
            centres, assigns every match to its nearest centre, moves each centre to the mean of
            what it captured, and repeats until nothing moves. <strong>Hierarchical</strong>{' '}
            clustering instead builds a whole tree: it begins with every match in a group of its
            own, repeatedly merges the two closest groups, and continues until one group remains.
            The number of clusters is then chosen afterwards by cutting the tree at a height.
          </p>
          <p>
            The choice of distance decides what <em>close</em> means. k-means here uses
            <strong> squared Euclidean distance</strong>, the ordinary straight-line distance,
            which asks whether two matches had similar magnitudes. The hierarchical model uses
            <strong> cosine distance</strong>, which measures the angle between two matches
            treated as vectors and ignores their overall size; two innings with the same balance
            of boundaries, dots and wickets are close under cosine even if one scored far more
            runs. Average linkage is used when merging, meaning the distance between two groups is
            the mean distance across all pairs spanning them. Because the raw columns mix run
            totals in the hundreds with ratios between zero and one, every feature is
            standardised to zero mean and unit variance first. Without that step both distance
            measures would effectively rank matches by whichever column happened to have the
            widest range.
          </p>
          <div className="analysis-figure-grid">
            <Figure
              name="concept-kmeans-steps.png"
              alt="Three panels showing k-means choosing centres, assigning points and moving centres"
              caption="Figure 1: Partitional clustering with k-means on a small made-up example. Starting centres are placed, every point joins its nearest centre, and each centre moves to the mean of its points until nothing changes."
              wide
            />
            <Figure
              name="concept-hierarchical-distance.png"
              alt="A small dendrogram beside a diagram comparing Euclidean and cosine distance"
              caption="Figure 2: Left, hierarchical clustering merges the closest groups step by step and is cut afterwards to give the clusters. Right, Euclidean distance measures the straight line between two points while cosine distance measures only the angle between them."
              wide
            />
          </div>
        </section>

        <section className="assignment-section">
          <h3>Data Prep</h3>
          <p>
            Clustering requires <strong>unlabelled numeric data only</strong>. It cannot accept
            text, and it must not be shown the answer, because the entire point is to discover
            structure rather than to reproduce a category that was handed over. Every text column
            was therefore dropped rather than encoded, and so were the result label, the winning
            team, the format and the gender. Format in particular is withheld deliberately: if the
            clusters rediscover it on their own, that is evidence the measurements capture
            something real, and that test is only valid if the model never sees it.
          </p>
          <p>
            What remains is {results ? results.n_features : 11} numeric measurements describing how
            the runs were accumulated. All {results ? results.n_matches.toLocaleString() : ''} matches
            are used. Each column is then standardised, so a one-unit difference means one standard
            deviation in every direction rather than one run in one column and one percentage point
            in another.
          </p>
          <div className="raw-clean-grid">
            <Figure
              name="clustering-input-sample.png"
              alt="Table image of six rows of the unlabelled numeric clustering input"
              caption="Figure 3: Six rows of the clustering input as recorded. There is no label column and no text column anywhere in this table, which is the requirement for an unsupervised method."
              wide
            />
            <Figure
              name="clustering-input-standardised.png"
              alt="Table image of the same six rows after standardising each column"
              caption="Figure 4: The same six rows after standardising, which is the matrix both clustering methods actually receive. A value of 1 means one standard deviation above that column's average."
              wide
            />
          </div>
          <DataLinks items={[
            { href: dataUrl('clustering-input-sample.csv'), label: 'Clustering input, before scaling (CSV)', download: true },
            { href: dataUrl('clustering-input-standardised.csv'), label: 'Clustering input, standardised (CSV)', download: true },
            { href: dataUrl('cricsheet-matches-clean.csv'), label: 'Cleaned source data (CSV)', download: true },
            { href: dataUrl('cricsheet-matches-raw.csv'), label: 'Raw source data (CSV)', download: true },
            { href: 'https://cricsheet.org/downloads/', label: 'Original raw archives' },
          ]} />
        </section>

        <section className="assignment-section">
          <h3>Code</h3>
          <p>
            Written in Python, using <em>scikit-learn</em> for k-means, the silhouette scores and
            the standardiser, and <em>SciPy</em> for the cosine distance matrix and the
            average-linkage tree.
          </p>
          <CodeLinks items={[
            { file: 'clustering_pca.py', label: 'clustering_pca.py — clustering, PCA and SVD' },
            { file: 'concept_figures.py', label: 'concept_figures.py — overview diagrams' },
            { file: 'build_dataset.py', label: 'build_dataset.py — upstream data pipeline' },
          ]} />
        </section>

        <section className="assignment-section">
          <h3>Results</h3>
          {results ? (
            <>
              <p>
                k-means was run for every k from 2 to 8. The three headline values requested were
                k = 2, k = 3 and k = 4, scoring{' '}
                {Object.entries(results.headline_k).map(([k, score], index, all) => (
                  <span key={k}>{index > 0 ? (index === all.length - 1 ? ' and ' : ', ') : ''}
                    <strong>{score.toFixed(3)}</strong> at k = {k}</span>
                ))}
                {' '}on the silhouette measure. The silhouette compares how close each match sits
                to its own group against how close it sits to the nearest rival group, on a scale
                from -1 to 1, so higher is better. It falls away steadily as k grows, which says
                that splitting the data more finely produces groups that are no longer
                well separated.
                {results.kmeans_tied_with_hierarchical_k ? (
                  <>
                    {' '}At the top, however, k-means cannot choose on its own: its best score,{' '}
                    {results.kmeans_best_silhouette.toFixed(3)} at k = {results.kmeans_best_k}, is
                    within {results.silhouette_tie_tolerance} of its score at k ={' '}
                    {results.chosen_k}, a gap too small to treat as a real preference.
                  </>
                ) : null}
              </p>
              <div className="metric-strip">
                <div><span>Best k (k-means)</span><strong>{results.kmeans_best_k}</strong></div>
                <div><span>Best k (hierarchical)</span><strong>{results.hierarchical_best_k}</strong></div>
                <div><span>Agreement between them</span><strong>{results.adjusted_rand_index.toFixed(3)}</strong></div>
              </div>
              <p>
                The hierarchical model, using cosine distance on a format-balanced sample of{' '}
                {results.hierarchical_sample_size.toLocaleString()} matches,
                {results.methods_agree_on_k
                  ? ' independently reached the same answer: its silhouette also peaks at k = '
                  : ' gives a clearer answer: its silhouette peaks at k = '}
                {results.hierarchical_best_k}, at{' '}
                {results.hierarchical_best_silhouette.toFixed(3)}.
                {results.kmeans_tied_with_hierarchical_k
                  ? ` Because the k-means scores were effectively tied, k = ${results.chosen_k} was used as the number of clusters that both methods support, and every cluster figure below uses it.`
                  : ''}
                {' '}The dendrogram shows the same conclusion visually, splitting into two long
                branches that join only at the very top of the tree. Agreement between the two
                solutions was measured with the adjusted Rand index, which scores 1 for identical
                groupings and 0 for the agreement expected by chance; the two methods scored{' '}
                <strong>{results.adjusted_rand_index.toFixed(3)}</strong>. Two methods using
                different distance measures and different algorithms almost never agree that
                closely unless the structure they are describing is genuinely present.
              </p>
              <div className="analysis-figure-grid">
                <Figure
                  name="silhouette-comparison.png"
                  alt="Line chart of silhouette score against number of clusters for both methods"
                  caption={`Figure 5: Silhouette scores for both methods across k = 2 to 8, with the chosen k marked. ${results.methods_agree_on_k
                    ? `Both methods score highest at k = ${results.chosen_k}, the average-linkage curve by a wide margin, and neither supports a larger number of clusters.`
                    : `The k-means curve is almost level between its best k and k = ${results.chosen_k}, while the average-linkage curve is highest at k = ${results.chosen_k} by a wide margin.`}`}
                />
                <Figure
                  name="silhouette-profile.png"
                  alt="Silhouette width of individual matches grouped by cluster"
                  caption="Figure 6: The silhouette width of individual matches at the chosen k, sorted within each cluster. Almost all values are positive, meaning very few matches sit closer to the other group than to their own."
                />
                <Figure
                  name="cluster-map.png"
                  alt="Scatter plot of matches on two principal components coloured by k-means cluster"
                  caption="Figure 7: Every match placed on the first two principal components and coloured by its k-means group, with crosses marking the cluster centres. The two groups occupy clearly separate regions with only a narrow band of overlap."
                />
                <Figure
                  name="dendrogram.png"
                  alt="Average-linkage dendrogram built on cosine distance"
                  caption="Figure 8: The hierarchical merge tree, read from the individual matches at the bottom upward to a single group at the top. The dashed line marks the height at which the tree was cut to produce two clusters."
                />
                <Figure
                  name="cluster-profiles.png"
                  alt="Heatmap of mean standardised feature values within each cluster"
                  caption="Figure 9: What actually separates the two clusters, measured in standard deviations from the overall mean. Cluster 0 is long, slow and dot-heavy; cluster 1 is short, fast and boundary-heavy."
                  wide
                />
                <Figure
                  name="cluster-composition.png"
                  alt="Stacked bars showing the format mix and result mix inside each cluster"
                  caption="Figure 10: The format and result composition of each cluster, neither of which was available when fitting. The format split is almost perfect, while the result split sits near even in both clusters."
                  wide
                />
              </div>
              <p>
                Comparing the clusters against the withheld information makes their meaning plain.
                Cluster 0 holds {results.cluster_sizes['0'].toLocaleString()} matches averaging{' '}
                {results.cluster_mean_runs['0']} runs, and cluster 1 holds{' '}
                {results.cluster_sizes['1'].toLocaleString()} averaging{' '}
                {results.cluster_mean_runs['1']}. Checked against the format column the model never
                received, the groups correspond almost exactly to the fifty-over and twenty-over
                games. Checked against the result label, both clusters are close to an even split
                between totals defended and totals chased, at{' '}
                {percent(results.cluster_defended_rate['0'])} and{' '}
                {percent(results.cluster_defended_rate['1'])}.
              </p>
            </>
          ) : pending('the clustering results')}
        </section>

        <section className="assignment-section">
          <h3>Conclusions</h3>
          <p>
            The strongest natural division in international cricket is the format itself, and it
            is strong enough that two different methods recover it without ever being told it
            exists. This is a meaningful result rather than a trivial one: it says the fifty-over
            and twenty-over games are not simply long and short versions of one activity but
            genuinely distinct competitions, separable purely from the shape of an innings. The
            separation is driven by how runs were accumulated rather than by how many were scored,
            since the measurements that carry it are scoring rate, boundary share and dot-ball
            share. The near-perfect agreement between a magnitude-based distance and an
            angle-based distance makes it unlikely that this is an artefact of one modelling choice.
          </p>
          <p>
            Just as informative is what clustering did <em>not</em> find. No grouping emerged that
            corresponds to winning or losing: both clusters split almost evenly between totals
            defended and totals chased. In other words, the natural structure of the data is about
            the <em>kind</em> of cricket being played, not about who won it. That is a useful
            negative result, because it says the match outcome is not simply a by-product of an
            obvious scoring pattern and will need a method that is actually given the answer to
            learn from. That is exactly what the Naive Bayes and Decision Tree tabs do.
          </p>
        </section>
      </section>
    )
  }

  // -------------------------------------------------------------------- PCA

  const renderPca = () => {
    const results = unsupervised
    return (
      <section className="content-panel assignment-panel">
        <header className="assignment-heading">
          <span className="eyebrow">Dimensionality reduction</span>
          <h2>PCA and SVD</h2>
          <p>Replacing eleven overlapping measurements with a handful of independent ones.</p>
        </header>

        <section className="assignment-section">
          <h3>Overview</h3>
          <p>
            Principal Component Analysis replaces the original variables with a new set of
            directions called principal components. The components are built so that the first
            captures as much of the variation in the data as any single direction can, the second
            captures as much of what remains as possible while sitting at right angles to the
            first, and so on. Because they are mutually perpendicular, the components do not
            repeat each other&apos;s information, which is the central advantage over the original
            columns.
          </p>
          <p>
            Underneath this sits an <strong>eigenvalue</strong> and <strong>eigenvector</strong>{' '}
            problem. The relationships among the standardised columns are summarised in a
            correlation matrix. An eigenvector of that matrix is a direction that the matrix
            stretches without rotating, and its eigenvalue is the factor by which it stretches.
            In this setting the eigenvectors <em>are</em> the principal components, giving the
            direction, and each eigenvalue <em>is</em> the variance captured along that direction.
            Ordering the eigenvalues from largest to smallest therefore orders the components from
            most to least informative, and dividing each eigenvalue by their total gives the share
            of variance that component explains. Because the data was standardised, the
            eigenvalues sum to the number of variables, and an eigenvalue above 1 marks a
            component carrying more information than any single original column.
          </p>
          <p>
            <strong>Dimensionality reduction</strong> means keeping only the leading components and
            discarding the rest. High-dimensional data causes real difficulties. Distances become
            less discriminating as dimensions multiply, so neighbours and strangers start to look
            equally far apart and methods that rely on distance quietly degrade. The number of
            observations needed to cover a space grows explosively with its dimension, so models
            overfit. Correlated columns duplicate the same underlying signal and give it undue
            weight. Nothing can be plotted beyond three dimensions, so the data cannot be
            inspected directly. Reducing the dimensions addresses all four at once, at the cost of
            discarding some information, and the scree plot is how that trade is judged.
          </p>
          <div className="analysis-figure-grid">
            <Figure
              name="concept-pca-eigenvectors.png"
              alt="A two-dimensional point cloud with its two eigenvectors, and the same points projected onto the first"
              caption="Figure 1: Left, the eigenvectors of a small made-up dataset point along its directions of greatest spread, and each eigenvalue gives the variance along its arrow. Right, keeping only the first component replaces two columns with one while keeping most of the variation."
              wide
            />
            <Figure
              name="concept-dimensionality.png"
              alt="Line chart showing the gap between nearest and farthest distances shrinking as dimensions increase"
              caption="Figure 2: For random points, the farthest neighbour is many times farther away than the nearest in two dimensions but only slightly farther in a thousand. This is why distance-based methods weaken as columns are added, and one reason to reduce dimensions first."
            />
          </div>
        </section>

        <section className="assignment-section">
          <h3>Data Prep</h3>
          <p>
            PCA requires a complete numeric matrix with no missing values and no text, and it is
            unsupervised, so no label is supplied. It is also highly sensitive to scale: because it
            maximises variance, any column measured in large units would dominate the leading
            component simply by being large. The same{' '}
            {results ? results.n_features : 11}-column standardised matrix used for clustering is
            therefore used here, which is equivalent to analysing the correlation matrix rather
            than the covariance matrix.
          </p>
          <div className="raw-clean-grid">
            <Figure
              name="clustering-input-sample.png"
              alt="Table image of six rows of the numeric PCA input"
              caption="Figure 3: The same unlabelled numeric matrix used for clustering, which is the required input form for PCA. Every column is a number and no row is missing a value."
              wide
            />
            <Figure
              name="clustering-input-standardised.png"
              alt="Table image of the same six rows after standardising"
              caption="Figure 4: The same rows after standardising, which is what PCA actually decomposes. Standardising before decomposition is what stops the run-total columns from absorbing the first component."
              wide
            />
          </div>
          <DataLinks items={[
            { href: dataUrl('clustering-input-sample.csv'), label: 'PCA input, before scaling (CSV)', download: true },
            { href: dataUrl('clustering-input-standardised.csv'), label: 'PCA input, standardised (CSV)', download: true },
            { href: dataUrl('cricsheet-matches-clean.csv'), label: 'Cleaned source data (CSV)', download: true },
            { href: dataUrl('cricsheet-matches-raw.csv'), label: 'Raw source data (CSV)', download: true },
            { href: 'https://cricsheet.org/downloads/', label: 'Original raw archives' },
          ]} />
        </section>

        <section className="assignment-section">
          <h3>Code</h3>
          <p>
            Written in Python. <em>scikit-learn</em> provides the PCA implementation and the
            standardiser, and <em>NumPy</em> provides the singular value decomposition used to
            confirm the relationship between singular values and eigenvalues.
          </p>
          <CodeLinks items={[
            { file: 'clustering_pca.py', label: 'clustering_pca.py — clustering, PCA and SVD' },
            { file: 'concept_figures.py', label: 'concept_figures.py — overview diagrams' },
          ]} />
        </section>

        <section className="assignment-section">
          <h3>Results</h3>
          {results ? (
            <>
              <div className="metric-strip">
                <div><span>PC1 + PC2 variance</span><strong>{percent(results.pc1_pc2_variance)}</strong></div>
                <div><span>Components for 90%</span><strong>{results.components_for_90_percent} of {results.n_features}</strong></div>
                <div><span>Eigenvalues above 1</span><strong>{results.eigenvalues_above_one}</strong></div>
              </div>
              <p>
                The first component explains{' '}
                {percent(results.explained_variance_ratio[0])} of the variation and the second{' '}
                {percent(results.explained_variance_ratio[1])}, so a two-dimensional picture
                retains {percent(results.pc1_pc2_variance)} of everything in the original eleven
                columns. Reaching ninety percent takes{' '}
                {results.components_for_90_percent} components, which is a genuine reduction from{' '}
                {results.n_features} while discarding only a tenth of the information.{' '}
                {results.eigenvalues_above_one} eigenvalues exceed 1, and by the common rule of
                thumb those are the components worth keeping. That no single component dominates is
                itself the sign of a well-scaled problem; a first component near 99 percent would
                indicate one unstandardised column swamping the rest.
              </p>
              <div className="analysis-figure-grid">
                <Figure
                  name="pca-scree.png"
                  alt="Scree plot of variance explained per component with a cumulative line"
                  caption="Figure 5: The share of variance captured by each component, with the running total on the right axis. The first two components carry two thirds of the variation and five are needed to pass ninety percent."
                />
                <Figure
                  name="pca-biplot.png"
                  alt="PCA biplot showing matches as points and original features as arrows"
                  caption="Figure 6: Matches drawn on the first two components, with arrows showing the direction each original measurement points. Arrows close together describe measurements that tend to rise and fall together."
                />
              </div>
              <p>
                Reading the biplot is a matter of reading the arrows. Each arrow points in the
                direction in which that original measurement increases, its length shows how
                strongly it loads on the two components displayed, and the angle between two
                arrows reflects their correlation: a small angle means they rise together, a
                straight angle means one rises as the other falls, and a right angle means they
                are unrelated. Here the run-rate arrows and the boundary-share arrow point one
                way while the dot-ball arrow points almost directly opposite, which is the visual
                form of the correlations seen in the exploratory heatmap. The innings-length and
                total-runs arrows point upward, nearly perpendicular to the scoring-rate arrows,
                showing that how long an innings lasted and how fast it was scored are close to
                independent.
              </p>
              <p>
                The two components therefore have readable meanings. PC1 is a
                <strong> tempo</strong> axis, loading positively on run rate and boundaries and
                negatively on dot balls. PC2 is a <strong>volume</strong> axis, loading on overs
                faced and runs scored in both innings. That matches the cluster structure exactly:
                the format split that both clustering methods found is a split along these two
                axes, which is why the cluster scatter on the previous tab separates so cleanly.
              </p>
              <div className="analysis-figure-grid">
                <Figure
                  name="pca-loadings.png"
                  alt="Heatmap of feature loadings on the first four principal components"
                  caption="Figure 7: How strongly each original measurement contributes to the first four components. The alternating signs on PC1 confirm it contrasts fast, boundary-driven innings against slow, dot-heavy ones."
                  wide
                />
                <Figure
                  name="svd-spectrum.png"
                  alt="Singular values of the centred matrix beside the eigenvalues of the correlation matrix"
                  caption="Figure 8: The singular values from the decomposition beside the eigenvalues they produce. Each eigenvalue is the square of its singular value divided by one less than the number of matches, which is the algebraic link between SVD and PCA."
                  wide
                />
              </div>
              <p>
                Singular value decomposition factorises the centred data matrix directly into
                three parts, and it is how PCA is computed in practice because it is numerically
                more stable than forming the correlation matrix first. The connection is exact:
                squaring each singular value and dividing by one less than the number of matches
                reproduces the eigenvalues plotted beside them. The spectrum falls away smoothly
                rather than collapsing after the first value, which is the same conclusion the
                scree plot reaches by a different route.
              </p>
            </>
          ) : pending('the PCA results')}
        </section>

        <section className="assignment-section">
          <h3>Conclusions</h3>
          <p>
            The eleven measurements describing an innings are not eleven independent facts; they
            are closer to five, and largely to two. Almost all of what distinguishes one match
            from another can be expressed as a combination of how fast the runs came and how many
            of them there were in total. For the topic, this says that the vocabulary cricket uses
            to describe an innings is highly redundant, and that run rate, boundary share and
            dot-ball percentage are three ways of describing a single underlying quantity, the
            tempo of the innings.
          </p>
          <p>
            Practically, this justifies the small feature set used by the later models and
            explains why they do not need dozens of inputs. It also confirms the clustering result
            from an entirely independent direction: the format separation found there appears here
            as the dominant pair of components, which means the same structure is visible whether
            one asks how matches group or how they vary. One limitation is worth stating plainly.
            PCA finds only directions that are straight lines through the data, so any relationship
            that bends is invisible to it, and the roughly ten percent of variation discarded here
            is not guaranteed to be noise.
          </p>
        </section>
      </section>
    )
  }

  // ----------------------------------------------------------- naive bayes

  const renderNaiveBayes = () => {
    const results = supervised
    const nb = results?.naive_bayes
    return (
      <section className="content-panel assignment-panel">
        <header className="assignment-heading">
          <span className="eyebrow">Supervised learning</span>
          <h2>Naive Bayes</h2>
          <p>Predicting the result of a match from the first innings alone.</p>
        </header>

        <section className="assignment-section">
          <h3>Overview</h3>
          <p>
            Naive Bayes is a probabilistic classifier built on Bayes&apos; theorem. For a match it
            asks a simple question: given everything observed in the first innings, which outcome
            is more probable? It answers by combining how common each outcome is in general with
            how typical the observed measurements are of each outcome. Formally it computes the
            probability of each class given the evidence as proportional to the probability of the
            class multiplied by the probability of the evidence given that class, and assigns
            whichever class scores higher.
          </p>
          <p>
            The <strong>naive</strong> part is an assumption: that every feature is independent of
            every other once the class is known. That assumption is plainly false here, since run
            rate and boundary share are strongly related, and PCA on the previous tab quantified
            exactly how related. The method is nonetheless used widely because it is fast, needs
            very little training data, handles many features comfortably, and is often accurate
            even when its assumption is violated, because it only needs to rank the classes
            correctly rather than to estimate their probabilities precisely. It is a standard
            baseline for text classification, spam filtering, document categorisation and medical
            triage.
          </p>
          <p>
            The variants differ in what they assume about the features themselves.
            <strong> Multinomial Naive Bayes</strong>, the standard form used here, models each
            feature as a count drawn from a multinomial distribution, which is why it is the usual
            choice for word frequencies in a document and why it requires every input to be
            non-negative. <strong>Bernoulli Naive Bayes</strong> instead treats every feature as a
            binary on/off indicator and models the probability that each is switched on for each
            class. The key difference is that Bernoulli explicitly uses the <em>absence</em> of a
            feature as evidence, whereas multinomial simply records a count of zero and moves on;
            for text, Bernoulli asks whether a word appears at all while multinomial asks how
            often. <strong>Gaussian Naive Bayes</strong> is included as a third comparison and
            assumes each feature follows a normal distribution within each class, which suits
            continuous measurements such as run rate.
          </p>
          <div className="analysis-figure-grid">
            <Figure
              name="class-separation.png"
              alt="Four histograms comparing the two outcomes across key measurements"
              caption="Figure 1: The distribution of four key measurements within each outcome, which is precisely what Naive Bayes estimates during training. Run rate separates the two outcomes well while wickets lost separates them hardly at all."
              wide
            />
            <Figure
              name="nb-roc-curves.png"
              alt="ROC curves for the three Naive Bayes variants"
              caption="Figure 2: Each variant's trade-off between catching true results and raising false alarms, against the diagonal that random guessing would produce. All three sit well above the diagonal, so all three carry genuine signal."
            />
          </div>
        </section>

        <section className="assignment-section">
          <h3>Data Prep</h3>
          <p>
            Supervised learning requires <strong>labelled</strong> data: every row must carry the
            answer the model is meant to learn. The label here is whether the first-innings total
            was <em>Defended</em> or <em>Chased</em>, derived by comparing the winning team against
            the team that batted first. Unlabelled rows cannot be used at all, which is why
            abandoned matches and ties were removed during cleaning.
          </p>
          <p>
            Choosing the features matters as much as choosing the label. Every second-innings
            column was deliberately excluded, because those columns describe the chase itself and
            a model given them would be reading the answer off its own input rather than
            predicting it. What remains is {results ? results.n_features : 14} measurements
            available at the innings break: seven counts, four rates, and three context
            indicators for format, gender and whether the toss winner chose to bat.
            scikit-learn&apos;s Multinomial Naive Bayes also requires numeric, non-negative input,
            and its columns arrive on very different scales, so all fourteen columns were rescaled
            onto the range 0 to 1 using limits learned from the training data only (Figure 7). The
            Bernoulli model required a different preparation again (Figure 8): each measured
            column was split at its training-set median into above-typical and
            at-or-below-typical, while the three yes/no context columns were already 0 or 1 and
            were used as they are.
          </p>
          <p>
            The data was then split into a <strong>training set</strong> used to build the model
            and a <strong>testing set</strong> used only to measure it, in a 70/30 stratified
            split. The two must be <strong>disjoint</strong>, sharing no row, for a simple reason:
            a model can memorise rows it has seen, so measuring it on training data reports how
            well it remembers rather than how well it generalises. A model tested on its own
            training data can look excellent and still fail completely on a new match. Stratifying
            keeps the same proportion of each outcome in both halves, so the test set is a fair
            sample rather than an accidentally lopsided one. The split was verified to share zero
            rows, and each file carries the match ID (not used as a feature) so that anyone can
            confirm no match appears in both; Figures 5 and 6 show the first rows of each.
          </p>
          <div className="raw-clean-grid">
            <Figure
              name="supervised-data-sample.png"
              alt="Table image showing labelled rows with the label column first"
              caption="Figure 3: Labelled rows as supplied to the model, with the answer in the leading column. Every row carries its outcome, which is what separates supervised from unsupervised data."
              wide
            />
            <Figure
              name="train-test-split.png"
              alt="Bar charts showing the sizes of the training and testing sets and their class balance"
              caption="Figure 4: The 70/30 split and the class balance within each half. The two sets share no match, and both preserve the same near-even division between the outcomes."
              wide
            />
            <Figure
              name="train-set-sample.png"
              alt="Table image of the first rows of the training set with match IDs and labels"
              caption="Figure 5: The first rows of the training set, which is the only data the model learns from. The match ID identifies each fixture and is not given to the model."
              wide
            />
            <Figure
              name="test-set-sample.png"
              alt="Table image of the first rows of the testing set with match IDs and labels"
              caption="Figure 6: The first rows of the testing set, held back until the model is finished. None of these match IDs appears anywhere in the training set."
              wide
            />
            <Figure
              name="nb-multinomial-input.png"
              alt="Table image of training rows rescaled to the range zero to one"
              caption="Figure 7: Training rows as the multinomial model receives them, with every column rescaled onto 0 to 1. This keeps every value non-negative, which the multinomial model requires."
              wide
            />
            <Figure
              name="nb-bernoulli-input.png"
              alt="Table image of training rows converted to zeros and ones"
              caption="Figure 8: Training rows as the Bernoulli model receives them, with every value reduced to 0 or 1. A 1 means the value was above the training-set median, or yes for the three context columns."
              wide
            />
          </div>
          {results ? (
            <div className="metric-strip">
              <div><span>Training rows</span><strong>{results.train_rows.toLocaleString()}</strong></div>
              <div><span>Testing rows</span><strong>{results.test_rows.toLocaleString()}</strong></div>
              <div><span>Rows in both</span><strong>{results.overlapping_rows}</strong></div>
            </div>
          ) : null}
          <DataLinks items={[
            { href: dataUrl('supervised-train.csv'), label: 'Training set (CSV)', download: true },
            { href: dataUrl('supervised-test.csv'), label: 'Testing set (CSV)', download: true },
            { href: dataUrl('cricsheet-matches-clean.csv'), label: 'Cleaned source data (CSV)', download: true },
            { href: dataUrl('cricsheet-matches-raw.csv'), label: 'Raw source data (CSV)', download: true },
            { href: 'https://cricsheet.org/downloads/', label: 'Original raw archives' },
          ]} />
        </section>

        <section className="assignment-section">
          <h3>Code</h3>
          <p>
            Written in Python, using <em>scikit-learn</em> for all three Naive Bayes variants, the
            train/test split, the rescaling and the evaluation measures.
          </p>
          <CodeLinks items={[
            { file: 'supervised_models.py', label: 'supervised_models.py — Naive Bayes and Decision Trees' },
            { file: 'build_dataset.py', label: 'build_dataset.py — upstream data pipeline' },
          ]} />
        </section>

        <section className="assignment-section">
          <h3>Results</h3>
          {nb ? (
            <>
              <div className="metric-strip">
                <div><span>Multinomial NB</span><strong>{percent(nb['Multinomial NB'].accuracy)}</strong></div>
                <div><span>Bernoulli NB</span><strong>{percent(nb['Bernoulli NB'].accuracy)}</strong></div>
                <div><span>Gaussian NB</span><strong>{percent(nb['Gaussian NB'].accuracy)}</strong></div>
              </div>
              <p>
                The required multinomial model reached{' '}
                <strong>{percent(nb['Multinomial NB'].accuracy)}</strong> accuracy on the held-out
                testing set. The right comparison is not zero but the majority-class baseline of{' '}
                {percent(results.majority_class_baseline)}, which is what guessing the more common
                outcome every time would achieve, so the model adds roughly{' '}
                {((nb['Multinomial NB'].accuracy - results.majority_class_baseline) * 100).toFixed(0)}{' '}
                points of genuine predictive power. Bernoulli reached{' '}
                {percent(nb['Bernoulli NB'].accuracy)} and Gaussian{' '}
                {percent(nb['Gaussian NB'].accuracy)}. That Gaussian edges ahead is unsurprising,
                since most of these features are continuous measurements rather than counts, and
                that Bernoulli trails slightly is also expected, since reducing each measurement to
                above or below its median throws away the magnitude.
              </p>
              <Figure
                name="nb-confusion-matrices.png"
                alt="Three confusion matrices, one per Naive Bayes variant"
                caption="Figure 9: Confusion matrices for all three variants, with counts and row percentages. The diagonal holds correct predictions and the off-diagonal the mistakes, broken down by which outcome was missed."
                wide
              />
              <p>
                The confusion matrices show where the errors fall. For the multinomial model,
                of {(nb['Multinomial NB'].confusion_matrix[0][0] + nb['Multinomial NB'].confusion_matrix[0][1]).toLocaleString()}{' '}
                matches that were actually chased down,{' '}
                {nb['Multinomial NB'].confusion_matrix[0][0].toLocaleString()} were identified
                correctly, while of{' '}
                {(nb['Multinomial NB'].confusion_matrix[1][0] + nb['Multinomial NB'].confusion_matrix[1][1]).toLocaleString()}{' '}
                totals that were actually defended,{' '}
                {nb['Multinomial NB'].confusion_matrix[1][1].toLocaleString()} were identified
                correctly. The model is noticeably better at recognising a total that will be
                chased than one that will be defended, which makes sense: a low or slowly scored
                total is a clear signal, whereas a strong total can still be overhauled by a good
                chase and nothing in the first innings reveals that. Area under the ROC curve was{' '}
                {nb['Multinomial NB'].roc_auc.toFixed(3)} for the multinomial model, and five-fold
                cross-validation on the training data gave{' '}
                {percent(nb['Multinomial NB'].cv_mean)} with a standard deviation of only{' '}
                {(nb['Multinomial NB'].cv_std * 100).toFixed(1)} points, so the headline figure is
                stable rather than a lucky split.
              </p>
            </>
          ) : pending('the Naive Bayes results')}
        </section>

        <section className="assignment-section">
          <h3>Conclusions</h3>
          <p>
            The outcome of an international cricket match can be anticipated at better than seven
            in ten from the first innings alone, before the chase has begun. For the topic this is
            a substantial finding, because it means a first-innings total is not merely a number
            but a reasonably strong statement about what is likely to follow. It also sets a
            sensible limit: three matches in ten still went the other way, and that residue is the
            genuine uncertainty that makes the sport worth watching. Anyone claiming a cricket
            result can be called reliably at the innings break is overstating the case.
          </p>
          <p>
            The pattern of errors is as informative as the accuracy. Totals that were going to be
            chased down were easier to spot than totals that would be defended, which says that a
            weak first innings is more diagnostic than a strong one. A side that bats poorly has
            usually settled its own fate; a side that bats well has only made its opponent&apos;s
            task harder. The three variants landing within{' '}
            {nb
              ? Math.round(100 * (Math.max(...Object.values(nb).map((m) => m.accuracy))
                  - Math.min(...Object.values(nb).map((m) => m.accuracy))))
              : 'a few'}{' '}
            points of each other, despite
            assuming quite different things about the data, suggests the signal is spread across
            several measurements rather than concentrated in one. That the independence assumption
            is violated and the model works anyway is a reminder that a classifier only has to
            rank the outcomes correctly, not describe the sport accurately.
          </p>
        </section>
      </section>
    )
  }

  // --------------------------------------------------------- decision trees

  const renderDecisionTrees = () => {
    const results = supervised
    const trees = results?.decision_trees
    const impurity = results?.impurity_example
    const depthStudy = results?.decision_tree_depth_study
    const treeNames = trees ? Object.keys(trees) : []
    const bestTreeName = trees
      ? treeNames.reduce((best, name) => (trees[name].accuracy > trees[best].accuracy ? name : best))
      : null
    const bestTree = bestTreeName ? trees[bestTreeName] : null
    // Share of each actual outcome the tree labelled correctly (row 0 is
    // Chased, row 1 is Defended), so the caption always matches the matrices.
    const recall = (matrix, row) => matrix[row][row] / (matrix[row][0] + matrix[row][1])
    const confusionCaption = trees
      ? 'Figure 10: Confusion matrices for the three trees on the held-out testing set. '
        + treeNames.map((name) => {
          const matrix = trees[name].confusion_matrix
          return `${name.split(' - ')[0]} identifies ${percent(recall(matrix, 0), 0)} of chased totals and ${percent(recall(matrix, 1), 0)} of defended ones`
        }).join('; ') + '.'
      : ''
    return (
      <section className="content-panel assignment-panel">
        <header className="assignment-heading">
          <span className="eyebrow">Supervised learning</span>
          <h2>Decision Trees</h2>
          <p>A sequence of yes-or-no questions that sorts a match toward its likely result.</p>
        </header>

        <section className="assignment-section">
          <h3>Overview</h3>
          <p>
            A decision tree classifies by asking a chain of yes-or-no questions. Each internal node
            tests one feature against one threshold, each branch follows one answer, and each leaf
            carries a prediction. To classify a new match the tree is walked from the root to a
            leaf. Its great advantage over most classifiers is that the finished model is directly
            readable: the path to any prediction can be written out as a sentence, which matters in
            any setting where a decision has to be justified rather than merely made. Trees also
            accept features on different scales without standardisation and capture interactions
            between features automatically.
          </p>
          <p>
            Building a tree means choosing, at every node, which feature and which threshold to
            split on, and that choice is made by measuring <strong>impurity</strong>: how mixed
            the outcomes are within a group. A group where every match has the same outcome is
            pure; a 50/50 group is maximally impure. <strong>Gini impurity</strong> is the
            probability that two items drawn at random from the group would have different labels,
            computed as one minus the sum of the squared class proportions, and runs from 0 when
            pure to 0.5 for a balanced two-class group. <strong>Entropy</strong> measures the same
            idea in bits of information, computed as the negative sum of each proportion times its
            own base-two logarithm, running from 0 when pure to 1 for a balanced two-class group.
            The two almost always choose the same splits; Gini is marginally cheaper to compute
            because it avoids logarithms, while entropy penalises mixed nodes slightly more
            sharply.
          </p>
          <Figure
            name="concept-impurity-curves.png"
            alt="Line chart of Gini impurity and entropy against the share of one class in a node"
            caption="Figure 1: Gini impurity and entropy for a two-class node as the share of one class moves from 0 to 1. Both are zero for a pure node and highest for an even 50/50 mix, which is why a good split is one that moves its children toward the edges of this chart."
          />
          <p>
            <strong>Information gain</strong> turns impurity into a decision rule. It is the
            impurity of the parent node minus the weighted average impurity of the children it
            produces, where each child is weighted by the share of rows it received. A split that
            separates the outcomes well leaves children that are purer than the parent, so the gain
            is large; a split that leaves both children as mixed as the parent gains nothing. At
            every node the algorithm evaluates every feature at every candidate threshold and keeps
            whichever produces the greatest gain, then repeats on each child. The figure below
            works one real split through the arithmetic.
          </p>
          {impurity ? (
            <p>
              Taking a concrete case from the training data: the parent node holds all{' '}
              {(impurity.left_count + impurity.right_count).toLocaleString()} training matches and
              is almost perfectly balanced between the two outcomes, so its Gini is{' '}
              {impurity.parent_gini.toFixed(4)} and its entropy is{' '}
              {impurity.parent_entropy.toFixed(4)}, both at their maximum for two classes.
              Splitting on {impurity.feature.toLowerCase()} at {impurity.threshold} sends{' '}
              {impurity.left_count.toLocaleString()} matches left, where entropy falls to{' '}
              {impurity.left_entropy.toFixed(4)}, and {impurity.right_count.toLocaleString()}{' '}
              right, where it falls to {impurity.right_entropy.toFixed(4)}. Weighting those two
              children by their size gives {impurity.weighted_child_entropy.toFixed(4)}, so the
              information gain is {impurity.parent_entropy.toFixed(4)} minus{' '}
              {impurity.weighted_child_entropy.toFixed(4)}, or{' '}
              <strong>{impurity.information_gain.toFixed(4)}</strong> bits. Measured with Gini
              instead, the weighted child impurity is{' '}
              {impurity.weighted_child_gini.toFixed(4)}, a drop of{' '}
              {(impurity.parent_gini - impurity.weighted_child_gini).toFixed(4)}. Both measures
              agree that the split is worth making, which is the usual outcome.
            </p>
          ) : null}
          <Figure
            name="impurity-example.png"
            alt="Worked example of Gini, entropy and information gain for a single split"
            caption={impurity
              ? `Figure 2: A real split from the training data worked through in full, splitting on first-innings run rate at its median. The split gains ${impurity.information_gain.toFixed(4)} bits of information and lowers the weighted Gini by ${(impurity.parent_gini - impurity.weighted_child_gini).toFixed(4)}.`
              : 'Figure 2: A real split from the training data worked through in full.'}
            wide
          />
          <p>
            It is in principle possible to build an <strong>infinite number of different trees</strong>
            {' '}from the same data, and the reason is worth stating carefully. Each continuous
            feature offers infinitely many thresholds, since run rate could be split at 6.15, at
            6.151, or at any value between; even restricting thresholds to midpoints between
            observed values leaves a number of splits that grows with the data, and those choices
            compound at every node. Features may also be reused at different depths, trees may be
            grown to any depth, and the same set of rules can be ordered in many different ways to
            produce structurally different trees that classify identically. Finding the smallest
            tree that fits a dataset is a computationally hard problem, so practical algorithms
            such as the one used here are <em>greedy</em>: they take the best split available at
            each node without reconsidering earlier choices. This is fast and usually good, but it
            gives no guarantee of the best tree overall, and it is why the three trees below differ
            despite being built from identical data.
          </p>
        </section>

        <section className="assignment-section">
          <h3>Data Prep</h3>
          <p>
            Decision trees are a supervised method, so they need <strong>labelled</strong> data in
            exactly the same sense as Naive Bayes: every row carries the <em>Defended</em> or
            <em> Chased</em> answer the tree is meant to learn. Unlabelled rows are unusable. The
            identical {results ? results.n_features : 14}-feature design matrix is used, with all
            second-innings columns excluded for the same reason as before, so that the comparison
            between the two methods is fair.
          </p>
          <p>
            Trees need less preparation than Naive Bayes because they are insensitive to scale: a
            threshold test does not care whether a column runs from 0 to 1 or from 0 to 500, so no
            rescaling or binarisation was applied. scikit-learn&apos;s implementation does require
            numeric input, so the format and gender columns were encoded as 0/1 indicators. The
            same 70/30 stratified split into a <strong>training set</strong> and a
            <strong> testing set</strong> is reused, with the same random seed, so both methods see
            exactly the same rows. The two sets must be <strong>disjoint</strong> because a tree
            grown deep enough can memorise its training data perfectly, reaching
            {depthStudy ? ` ${percent(depthStudy.deep_train_accuracy)} ` : ' '}
            training accuracy while performing far worse on unseen matches. Figure 12 in the Results shows
            precisely that gap opening, and it is only visible because every depth is scored on
            rows that were held out of its own fitting.
          </p>
          <div className="raw-clean-grid">
            <Figure
              name="supervised-data-sample.png"
              alt="Table image showing labelled rows with the label column first"
              caption="Figure 3: The labelled input, identical to the table used for Naive Bayes. Keeping the two methods on the same rows is what makes their accuracies directly comparable."
              wide
            />
            <Figure
              name="train-test-split.png"
              alt="Bar charts showing training and testing set sizes and class balance"
              caption="Figure 4: The same disjoint, stratified 70/30 split reused here. No match appears in both halves, which is what makes the reported accuracy an honest estimate."
              wide
            />
            <Figure
              name="train-set-sample.png"
              alt="Table image of the first rows of the training set with match IDs and labels"
              caption="Figure 5: The first rows of the training set the trees are grown from. The match ID identifies each fixture and is not given to the model."
              wide
            />
            <Figure
              name="test-set-sample.png"
              alt="Table image of the first rows of the testing set with match IDs and labels"
              caption="Figure 6: The first rows of the testing set used to score the finished trees. None of these match IDs appears anywhere in the training set."
              wide
            />
          </div>
          <DataLinks items={[
            { href: dataUrl('supervised-train.csv'), label: 'Training set (CSV)', download: true },
            { href: dataUrl('supervised-test.csv'), label: 'Testing set (CSV)', download: true },
            { href: dataUrl('cricsheet-matches-clean.csv'), label: 'Cleaned source data (CSV)', download: true },
            { href: dataUrl('cricsheet-matches-raw.csv'), label: 'Raw source data (CSV)', download: true },
            { href: 'https://cricsheet.org/downloads/', label: 'Original raw archives' },
          ]} />
        </section>

        <section className="assignment-section">
          <h3>Code</h3>
          <p>
            Written in Python, using <em>scikit-learn</em> for the tree implementation, the
            impurity criteria, the plotting of each tree and the evaluation measures. The worked
            Gini and entropy example in Figure 2 is computed directly with <em>NumPy</em> rather
            than read out of the library, so the arithmetic can be checked.
          </p>
          <CodeLinks items={[
            { file: 'supervised_models.py', label: 'supervised_models.py — Naive Bayes and Decision Trees' },
            { file: 'concept_figures.py', label: 'concept_figures.py — overview diagrams' },
            { file: 'build_dataset.py', label: 'build_dataset.py — upstream data pipeline' },
          ]} />
        </section>

        <section className="assignment-section">
          <h3>Results</h3>
          {trees ? (
            <>
              <p>
                Three trees were built from the same training data, differing in their impurity
                criterion and in how far they were allowed to grow. Tree A uses Gini and stops at
                depth 3. Tree B uses entropy and stops at depth 4. Tree C uses Gini, is allowed to
                reach depth 6, and requires at least 40 matches in every leaf. Select any tree to
                open it at full size, where every node can be read.
              </p>
              <div className="metric-strip">
                {treeNames.map((name) => (
                  <div key={name}>
                    <span>{name.split(' - ')[0]}</span>
                    <strong>{percent(trees[name].accuracy)}</strong>
                  </div>
                ))}
              </div>
              <div className="analysis-figure-grid">
                <Figure
                  name="dt-tree-a-gini-depth3.png"
                  alt="Decision tree diagram using Gini impurity limited to depth three"
                  caption="Figure 7: Tree A, the shallowest and most readable of the three, with eight leaves. It splits first on run rate, then on runs scored, which is the pattern every tree here repeats."
                  wide
                />
                <Figure
                  name="dt-tree-b-entropy-depth4.png"
                  alt="Decision tree diagram using entropy limited to depth four"
                  caption="Figure 8: Tree B, grown one level deeper using entropy rather than Gini. The extra depth nearly doubles the number of leaves without improving accuracy on unseen matches."
                  wide
                />
                <Figure
                  name="dt-tree-c-gini-depth6.png"
                  alt="Decision tree diagram using Gini to depth six with a minimum leaf size"
                  caption="Figure 9: Tree C, allowed to reach depth 6 but required to keep at least 40 matches in every leaf. The minimum leaf size is what stops it from fragmenting into tiny unreliable groups."
                  wide
                />
              </div>
              <Figure
                name="dt-confusion-matrices.png"
                alt="Three confusion matrices, one for each decision tree"
                caption={confusionCaption}
                wide
              />
              <div className="analysis-figure-grid">
                <Figure
                  name="dt-feature-importance.png"
                  alt="Horizontal bar chart of feature importance in the best tree"
                  caption="Figure 11: How much each measurement contributed to the best-performing tree's total impurity reduction. Run rate contributes the most and runs scored almost as much, which matches every tree here splitting on run rate first and runs second."
                />
                <Figure
                  name="dt-depth-curve.png"
                  alt="Line chart of training and testing accuracy against maximum tree depth"
                  caption="Figure 12: Training accuracy and 5-fold cross-validated accuracy as the depth limit is raised from 1 to 20, using the training set only. The training line climbs toward perfection while the cross-validated line peaks early and then declines, which is overfitting made visible."
                />
              </div>
              <p>
                The best of the three was <strong>{bestTreeName.split(' - ')[0]}</strong>{' '}
                at <strong>{percent(bestTree.accuracy)}</strong>, against the
                majority-class baseline of {percent(results.majority_class_baseline)}. The striking
                result is that the <em>shallowest</em> tree performed best. Tree A, with just{' '}
                {bestTree.leaves} leaves, beat the deeper trees on unseen matches while
                scoring lowest on its own training data, and the gap between its training and
                testing accuracy is only{' '}
                {((bestTree.train_accuracy - bestTree.accuracy) * 100).toFixed(1)}{' '}
                points. Figure 12 extends this across every depth from 1 to 20, using 5-fold
                cross-validation inside the training set so that the test set plays no part in
                choosing a depth. Training accuracy rises toward{' '}
                {depthStudy ? percent(depthStudy.deep_train_accuracy) : ''} while cross-validated
                accuracy peaks at depth {depthStudy ? depthStudy.best_depth : ''}
                {depthStudy?.best_depth === trees['Tree A - Gini, depth 3']?.depth
                  ? ', the same depth as Tree A,'
                  : ''}{' '}
                and then falls to{' '}
                {depthStudy ? percent(depthStudy.deep_cv_accuracy) : ''}. The deepest trees are
                memorising individual matches.
              </p>
              <p>
                All three trees place <em>first-innings run rate</em> at the root, and all three
                choose a threshold close to five runs per over, which is effectively the dividing
                line between the two formats that clustering found independently. The second level
                then tests the raw run total. This is a cricketing result stated in the tree&apos;s
                own vocabulary: the tempo of the innings is the first thing worth knowing, and the
                size of the total is interpreted in that context rather than on its own. Comparing
                the two methods, the trees edge out Naive Bayes by about{' '}
                {((bestTree.accuracy - results.naive_bayes['Multinomial NB'].accuracy) * 100).toFixed(1)}{' '}
                points, which is consistent with the trees being able to capture interactions that
                the independence assumption forbids.
              </p>
            </>
          ) : pending('the decision tree results')}
        </section>

        <section className="assignment-section">
          <h3>Conclusions</h3>
          <p>
            The clearest lesson for the topic is that <em>how fast</em> a side scored matters more
            than <em>how much</em> it scored. Every tree asks about run rate before it asks about
            runs, which inverts the way totals are usually discussed. A score of 160 means one
            thing in twenty overs and something entirely different in fifty, and the tree discovers
            that distinction on its own rather than being told it. For anyone assessing a total at
            the innings break, the practical advice the model offers is to establish the tempo
            first and only then judge the number.
          </p>
          <p>
            The second lesson is about the limits of complexity. The simplest tree, small enough to
            read in full on a single screen, predicted unseen matches better than either of its
            more elaborate rivals. The deeper trees learned the particular matches they were shown
            rather than the game those matches came from, and the depth curve makes that failure
            easy to see. This matters beyond the modelling, because it suggests that the handful of
            rules that genuinely govern whether a total is defended are few and fairly blunt. The
            remaining three matches in ten that the tree gets wrong are not waiting for a more
            complicated model; they are the part of cricket that the first innings genuinely does
            not determine.
          </p>
        </section>
      </section>
    )
  }

  // ------------------------------------------------------------- regression

  const renderRegression = () => {
    const results = part4
    const linear = results?.linear
    const logistic = results?.logistic
    const nb = supervised?.naive_bayes
    const recallOf = (matrix, row) => matrix[row][row] / (matrix[row][0] + matrix[row][1])
    return (
      <section className="content-panel assignment-panel">
        <header className="assignment-heading">
          <span className="eyebrow">Supervised learning</span>
          <h2>Regression</h2>
          <p>Predicting a number with a straight line, and a yes-or-no outcome with an S-curve.</p>
        </header>

        <section className="assignment-section">
          <h3>Overview</h3>
          <p>
            <strong>Linear regression</strong> predicts a number. It assumes the target can be
            written as a starting value, the intercept, plus a weighted sum of the inputs, and it
            chooses the weights that make the squared gaps between predicted and actual values as
            small as possible across the training data. Those gaps are called residuals, and
            minimising their squared total is known as ordinary least squares. Each fitted weight,
            or coefficient, has a direct reading: it is how much the prediction changes when that
            one input rises by a single unit while every other input is held fixed. Here linear
            regression is used to predict how many runs a first innings will finish with, using
            only what was known when the powerplay ended.
          </p>
          <p>
            <strong>Logistic regression</strong> predicts which of two classes an observation
            belongs to, together with how likely each class is. It starts from exactly the same
            kind of weighted sum, called the linear score <em>z</em>, but a score can be any number
            from minus infinity to plus infinity, which cannot be a probability. The{' '}
            <strong>sigmoid</strong> function, p = 1 / (1 + e<sup>−z</sup>), solves this by
            squeezing every score into the range 0 to 1: a score of 0 becomes a probability of 0.5,
            large positive scores approach 1 and large negative scores approach 0. The probability
            becomes a class by comparing it with a threshold, normally 0.5, which is the same as
            asking whether the score is above or below zero. Because the weights act on the score,
            each coefficient changes the <em>log-odds</em> of the outcome, and raising e to the
            power of a coefficient gives the factor by which the odds are multiplied.
          </p>
          <p>
            The two methods differ in what they predict and in how they are judged. Linear
            regression outputs an unbounded number and is fitted by minimising squared error, so it
            is scored by how far its predictions miss, using error measures such as RMSE and MAE and
            the share of variation it explains, R squared. Logistic regression outputs a
            probability and is fitted by maximising the likelihood of the observed classes, so it is
            scored like any classifier, with a confusion matrix and accuracy. Using a straight line
            for a yes-or-no target fails visibly, because the line runs below 0 and above 1, as the
            right-hand panel of Figure 2 shows. Here logistic regression answers the same question as
            Naive Bayes and the decision trees: at the innings break, will the total be defended or
            chased down?
          </p>
          <div className="analysis-figure-grid">
            <Figure
              name="concept-linear-regression.png"
              alt="Scatter of points with a fitted straight line and vertical residual segments"
              caption="Figure 1: Linear regression on a small made-up example, with the orange segments showing each residual. The fitted line is the one that makes the total of the squared residuals as small as possible, and its slope is the change in the target for each extra unit of input."
              wide
            />
            <Figure
              name="concept-sigmoid.png"
              alt="Sigmoid curve mapping a linear score to a probability, beside linear and logistic fits on yes/no data"
              caption="Figure 2: Left, the sigmoid turns any linear score into a probability, and the 0.5 threshold turns that probability into a class. Right, on a yes/no target a straight line runs outside 0 and 1, while the logistic curve always stays a valid probability."
              wide
            />
          </div>
        </section>

        <section className="assignment-section">
          <h3>Data Prep</h3>
          <p>
            Both models are supervised, so every row needs a <strong>label</strong>, the answer the
            model learns from, and the two models need different kinds of label. Linear regression
            needs a <strong>numeric target</strong>: the first-innings total in runs. Its inputs are
            the powerplay runs and powerplay wickets, plus whether the match was a twenty-over game,
            whether it was a women&apos;s match, and whether the toss winner chose to bat. Two
            further columns multiply the powerplay figures by the twenty-over indicator, which lets
            a powerplay run or wicket count differently in each format. Everything that happens
            after the powerplay is deliberately left out, because the run rate and overs of the full
            innings would give the total away.
          </p>
          <p>
            Logistic regression needs a <strong>two-class label</strong>, so it uses the same{' '}
            <em>Defended</em> or <em>Chased</em> label and the same fourteen first-innings
            measurements as Naive Bayes and the decision trees. Its inputs are standardised to zero
            mean and unit spread inside the model pipeline, using averages learned from the training
            rows only. That matters because the model is regularised, meaning large coefficients are
            penalised, and the penalty is only fair if every input is on the same scale.
          </p>
          <p>
            Both models reuse the <strong>same disjoint 70/30 split</strong> as Part 3, matched by
            match ID, so every model on this site is scored on the same{' '}
            {results ? results.test_rows.toLocaleString() : ''} test matches. The training set
            {results ? ` (${results.train_rows.toLocaleString()} matches)` : ''} builds the model and
            the testing set measures it. The two must be disjoint because a model can memorise the
            rows it has seen, so a score measured on training rows reports memory rather than the
            ability to predict a new match; the files share {results ? results.overlapping_rows : 0}{' '}
            match IDs. The test set was also kept out of every decision: the linear model&apos;s
            inputs and the logistic model&apos;s regularisation strength were both chosen by 5-fold
            cross-validation inside the training set, and each final model was scored on the test
            set exactly once.
          </p>
          <div className="raw-clean-grid">
            <Figure
              name="regression-data-sample.png"
              alt="Table image of the linear regression data with the total as the target"
              caption="Figure 3: The linear regression data, with the first-innings total as the numeric target. Every input column is known by the end of the powerplay, so the model is genuinely predicting ahead."
              wide
            />
            <Figure
              name="regression-train-sample.png"
              alt="Table image of the first rows of the linear regression training set"
              caption="Figure 4: The first rows of the linear regression training set. These are the same matches as the classification training set, with different columns."
              wide
            />
            <Figure
              name="regression-test-sample.png"
              alt="Table image of the first rows of the linear regression testing set"
              caption="Figure 5: The first rows of the linear regression testing set. None of these match IDs appears in the training set."
              wide
            />
            <Figure
              name="train-set-sample.png"
              alt="Table image of the first rows of the classification training set"
              caption="Figure 6: The first rows of the training set used by logistic regression, with the Defended or Chased label in front. It is the same file used by Naive Bayes and the decision trees."
              wide
            />
            <Figure
              name="test-set-sample.png"
              alt="Table image of the first rows of the classification testing set"
              caption="Figure 7: The first rows of the testing set used by logistic regression. Keeping one shared test set is what makes the comparison with Naive Bayes fair."
              wide
            />
          </div>
          <DataLinks items={[
            { href: dataUrl('regression-train.csv'), label: 'Linear regression training set (CSV)', download: true },
            { href: dataUrl('regression-test.csv'), label: 'Linear regression testing set (CSV)', download: true },
            { href: dataUrl('supervised-train.csv'), label: 'Logistic regression training set (CSV)', download: true },
            { href: dataUrl('supervised-test.csv'), label: 'Logistic regression testing set (CSV)', download: true },
            { href: dataUrl('cricsheet-matches-clean.csv'), label: 'Cleaned source data (CSV)', download: true },
            { href: dataUrl('cricsheet-matches-raw.csv'), label: 'Raw source data (CSV)', download: true },
            { href: 'https://cricsheet.org/downloads/', label: 'Original raw archives' },
          ]} />
        </section>

        <section className="assignment-section">
          <h3>Code</h3>
          <p>
            Written in Python with <em>scikit-learn</em>: <em>LinearRegression</em> for the total,
            and <em>LogisticRegression</em> inside a pipeline with <em>StandardScaler</em> for the
            result, tuned with <em>GridSearchCV</em>. Cross-validation uses <em>KFold</em> and{' '}
            <em>StratifiedKFold</em>, and <em>pandas</em> and <em>Matplotlib</em> handle the data and
            figures.
          </p>
          <CodeLinks items={[
            { file: 'regression_adaboost.py', label: 'regression_adaboost.py — linear and logistic regression, AdaBoost' },
            { file: 'concept_figures.py', label: 'concept_figures.py — overview diagrams' },
            { file: 'supervised_models.py', label: 'supervised_models.py — the shared train/test split' },
            { file: 'build_dataset.py', label: 'build_dataset.py — upstream data pipeline' },
          ]} />
        </section>

        <section className="assignment-section">
          <h3>Results</h3>
          {linear && logistic && nb ? (
            <>
              <h4>Linear regression: predicting the total from the powerplay</h4>
              <p>
                Three sets of inputs were compared by 5-fold cross-validation on the training set.
                The powerplay alone gave a cross-validated RMSE of{' '}
                {linear.candidates[0].cv_rmse.toFixed(1)} runs, adding format, gender and toss
                brought it down to {linear.candidates[1].cv_rmse.toFixed(1)}, and letting each
                format have its own powerplay slopes brought it to{' '}
                {linear.candidates[2].cv_rmse.toFixed(1)}. The model with the lowest error, &ldquo;
                {linear.chosen}&rdquo;, was then fitted on all training rows and scored once on the
                test set.
              </p>
              <Figure
                name="regression-feature-selection.png"
                alt="Bar chart of cross-validated RMSE for three candidate input sets"
                caption="Figure 8: Cross-validated error for the three candidate input sets, computed on the training set only. Knowing the format matters far more than anything else, and separate slopes per format help a little further."
              />
              <div className="metric-strip">
                <div><span>Test RMSE</span><strong>{linear.test_rmse.toFixed(1)} runs</strong></div>
                <div><span>Test MAE</span><strong>{linear.test_mae.toFixed(1)} runs</strong></div>
                <div><span>Test R squared</span><strong>{linear.test_r2.toFixed(2)}</strong></div>
              </div>
              <p>
                On the test set the model explains{' '}
                {percent(linear.test_r2, 0)} of the variation in first-innings totals (R squared{' '}
                {linear.test_r2.toFixed(2)}), and its predictions miss by{' '}
                {linear.test_mae.toFixed(0)} runs on average (MAE), with an RMSE of{' '}
                {linear.test_rmse.toFixed(0)} runs. For comparison, simply predicting each
                format&apos;s average total would miss by {linear.baseline_mae.toFixed(0)} runs on
                average, so the powerplay information cuts the typical error by about{' '}
                {(linear.baseline_mae - linear.test_mae).toFixed(0)} runs. Much of the R squared
                comes from separating the two formats; within a single format the model explains{' '}
                {percent(linear.test_r2_odi, 0)} of the variation in fifty-over totals and{' '}
                {percent(linear.test_r2_t20, 0)} in twenty-over totals. Errors are larger in the
                fifty-over game, {linear.test_mae_odi.toFixed(0)} runs against{' '}
                {linear.test_mae_t20.toFixed(0)}, because forty overs remain after its powerplay
                compared with fourteen in a twenty-over match.
              </p>
              <div className="analysis-figure-grid">
                <Figure
                  name="regression-predicted-actual.png"
                  alt="Scatter plot of predicted against actual first-innings totals coloured by format"
                  caption="Figure 9: Predicted against actual totals for every test match, with the dashed line marking a perfect prediction. The points follow the line in both formats, but the fifty-over cloud is wider because more of that innings remains after the powerplay."
                />
                <Figure
                  name="regression-residuals.png"
                  alt="Histograms of prediction errors by format"
                  caption="Figure 10: The prediction errors on the test set, split by format. Both are centred on zero, so the model is not systematically too high or too low, and the fifty-over errors are spread more widely."
                />
              </div>
              <p>
                Two coefficients carry the cricketing story. The <strong>powerplay runs</strong>{' '}
                coefficient is {linear.slopes.odi_run.toFixed(2)} in the fifty-over game and{' '}
                {linear.slopes.t20_run.toFixed(2)} in the twenty-over game: with everything else
                held equal, each extra run scored in the powerplay adds about two runs to the final
                total: the run itself, plus roughly one more later, because a fast start is usually
                extended rather than merely banked.
                The <strong>powerplay wickets</strong> coefficient is{' '}
                {linear.slopes.odi_wicket.toFixed(1)} in the fifty-over game and{' '}
                {linear.slopes.t20_wicket.toFixed(1)} in the twenty-over game: each wicket lost in
                the first ten overs of a fifty-over innings costs roughly{' '}
                {Math.abs(linear.slopes.odi_wicket).toFixed(0)} runs by the end, while an early
                wicket in a twenty-over innings costs only about{' '}
                {Math.abs(linear.slopes.t20_wicket).toFixed(0)}, since there is little time left for
                it to matter and every batter is expected to attack anyway.
              </p>

              <h4>Logistic regression: defended or chased?</h4>
              <p>
                The regularisation strength C was chosen from {logistic.c_grid.length} values
                between {logistic.c_grid[0]} and {logistic.c_grid[logistic.c_grid.length - 1]} by
                5-fold cross-validation on the training set. Smaller values of C penalise large
                coefficients more heavily. The best was C = {logistic.best_c}, with a
                cross-validated accuracy of {percent(logistic.best_cv_accuracy)}; the model was then
                refitted on all training rows with that setting and scored once on the test set.
              </p>
              <Figure
                name="logistic-tuning.png"
                alt="Line chart of cross-validated accuracy against the regularisation strength C"
                caption="Figure 11: Cross-validated accuracy for each value of C, using the training set only. Accuracy is almost flat across a wide range, so the result does not hinge on this setting."
              />
              <div className="metric-strip">
                <div><span>Test accuracy</span><strong>{percent(logistic.accuracy)}</strong></div>
                <div><span>Area under ROC curve</span><strong>{logistic.roc_auc.toFixed(3)}</strong></div>
                <div><span>Cross-validated accuracy</span><strong>{percent(logistic.best_cv_accuracy)}</strong></div>
              </div>
              <div className="analysis-figure-grid">
                <Figure
                  name="logistic-confusion-matrix.png"
                  alt="Confusion matrix for logistic regression on the testing set"
                  caption={`Figure 12: The logistic regression confusion matrix on the test set. It identifies ${percent(recallOf(logistic.confusion_matrix, 0), 0)} of the totals that were chased down and ${percent(recallOf(logistic.confusion_matrix, 1), 0)} of those that were defended.`}
                />
                <Figure
                  name="logistic-odds-ratios.png"
                  alt="Bar chart of odds multipliers for each input"
                  caption="Figure 13: How a one-standard-deviation increase in each input multiplies the odds of the total being defended, holding the others fixed. Bars to the right make defending more likely and bars to the left make it less likely."
                />
              </div>
              <p>
                The model was right on {percent(logistic.accuracy)} of the test matches, against{' '}
                {percent(results.majority_class_baseline)} for always guessing the more common
                outcome. To read a coefficient, recall that the <em>odds</em> of defending are the
                probability of defending divided by the probability of not defending, so even odds
                of 1 mean a 50 percent chance. The <strong>run rate</strong> coefficient means that,
                with the total and every other input held fixed, each extra run per over multiplies
                the odds of the total being defended by about{' '}
                <strong>{logistic.odds_per_run_rate.toFixed(2)}</strong>. Starting from even odds,
                that is a move from a 50 percent chance to roughly{' '}
                {percent(logistic.odds_per_run_rate / (1 + logistic.odds_per_run_rate), 0)}. Raw
                runs work the same way: each extra ten runs multiplies the odds by{' '}
                {logistic.odds_per_10_runs.toFixed(2)}. Some smaller bars point the opposite way to
                intuition, such as boundary share, because run rate, runs, boundaries and dot balls
                overlap heavily; once run rate and runs are fixed, those columns only adjust the
                details, so their individual coefficients should not be read on their own.
              </p>

              <h4>Comparison with Naive Bayes</h4>
              <p>
                On the same test matches, logistic regression reached{' '}
                {percent(logistic.accuracy)} against {percent(nb['Multinomial NB'].accuracy)} for the
                multinomial Naive Bayes model from Part 3, a gain of{' '}
                {((logistic.accuracy - nb['Multinomial NB'].accuracy) * 100).toFixed(1)} points, and{' '}
                {((logistic.accuracy - nb['Gaussian NB'].accuracy) * 100).toFixed(1)} points over the
                best Naive Bayes variant, Gaussian. Its area under the ROC curve also rises, from{' '}
                {nb['Multinomial NB'].roc_auc.toFixed(3)} to {logistic.roc_auc.toFixed(3)}. The
                likely reason is the independence assumption. Naive Bayes treats run rate, boundary
                share and dot-ball share as separate pieces of evidence and so counts the same
                information several times over, while logistic regression fits all the weights
                together and shares the credit among correlated inputs. Logistic regression is now
                the most accurate classifier on the site, narrowly ahead of AdaBoost.
              </p>
              <div className="analysis-figure-grid">
                <Figure
                  name="logistic-vs-naive-bayes.png"
                  alt="Bar chart comparing logistic regression with three Naive Bayes models"
                  caption="Figure 14: Logistic regression against the three Naive Bayes variants from Part 3, all scored on the same test matches. The dashed line is the accuracy of always guessing the more common outcome."
                />
                <Figure
                  name="final-model-comparison.png"
                  alt="Bar chart of test accuracy for every classifier on the site"
                  caption="Figure 15: Every classifier on the site, including the two boosting models added later, scored on the same untouched test set. Logistic regression finishes first, though the whole field sits within five points."
                />
              </div>
            </>
          ) : pending('the regression results')}
        </section>

        <section className="assignment-section">
          <h3>Conclusions</h3>
          <p>
            A good powerplay is worth roughly twice its value by the end of an innings. Every run
            scored in the opening overs tends to be followed by about another run later, which
            suggests that a fast start changes how the rest of the innings is played rather than
            simply putting runs in the bank. Early wickets matter far more in the fifty-over game,
            where a side that loses its openers cheaply has forty overs in which to feel the
            consequences, than in the twenty-over game, where there is little time left for caution
            to cost anything. At the same time, the powerplay explains only about two fifths of the
            variation in fifty-over totals and about half in twenty-over totals. The rest of the
            innings, with its partnerships, collapses and late acceleration, still decides much of
            the score.
          </p>
          <p>
            At the innings break, the outcome can be called correctly about three times in four, the
            best result on this site so far. The model behind that figure is simple enough to be
            explained in a sentence: a faster and larger total makes a defence more likely, and the
            pace of scoring adds information that the raw total does not. Because it gives a
            probability rather than a bare yes or no, it can also say how confident it is, which is
            what a live win-probability graphic on a broadcast needs. Roughly one match in four still
            goes against the prediction, and that remaining uncertainty belongs to the chase itself,
            which no amount of first-innings evidence can see in advance.
          </p>
        </section>
      </section>
    )
  }

  // --------------------------------------------------------------- adaboost

  const renderAdaBoost = () => {
    const results = part4
    const boost = results?.adaboost
    const trees = supervised?.decision_trees
    const treeA = trees?.['Tree A - Gini, depth 3']
    const recallOf = (matrix, row) => matrix[row][row] / (matrix[row][0] + matrix[row][1])
    return (
      <section className="content-panel assignment-panel">
        <header className="assignment-heading">
          <span className="eyebrow">Supervised learning</span>
          <h2>AdaBoost</h2>
          <p>Hundreds of one-question trees, each one focused on the matches the others got wrong.</p>
        </header>

        <section className="assignment-section">
          <h3>Overview</h3>
          <p>
            <strong>Boosting</strong> builds one strong model out of many weak ones, trained one
            after another, with each new model concentrating on the cases its predecessors got wrong.
            It is easiest to understand next to <strong>bagging</strong>, the other main way of
            combining trees. Bagging, the idea behind random forests, trains many full trees
            independently on random resamples of the data and lets them vote equally; because the
            trees do not depend on each other they can be built in parallel, and averaging them mainly
            reduces the variance of a single unstable tree. Boosting instead builds its models in
            sequence, and each one is shaped by the mistakes of the ones before it, which mainly
            reduces bias, the systematic errors a simple model makes.
          </p>
          <p>
            AdaBoost, short for adaptive boosting, usually works with <strong>decision stumps</strong>:
            trees with a single split, which ask one question such as &ldquo;was the run rate above
            five?&rdquo; and give an answer on each side. A stump on its own is a weak learner, only
            somewhat better than guessing. Training starts by giving every row the same weight. Each
            round fits a stump to the weighted data and measures its <strong>weighted error</strong>,
            the total weight of the rows it misclassifies. The rows it got wrong then have their weight
            increased and the rows it got right have their weight decreased, so the next stump is
            forced to pay attention to the hard cases.
          </p>
          <p>
            Each stump also receives a say in the final decision, its weight{' '}
            <strong>alpha</strong>, computed as one half of the natural log of (1 − error) / error. A
            stump with low error earns a large alpha, a stump that is no better than a coin flip, with
            error 0.5, earns an alpha of zero, and the same alpha sets how sharply the row weights
            change after that round. To classify a new match, every stump votes for a class and the
            votes are added up weighted by alpha, so accurate stumps count for more; the sign of the
            total decides the prediction. The <strong>learning rate</strong> scales every alpha down,
            so that each round changes the model less, which usually needs more rounds but can
            generalise better. Here AdaBoost answers the same Defended or Chased question as the other
            classifiers on this site.
          </p>
          <div className="analysis-figure-grid">
            <Figure
              name="concept-bagging-boosting.png"
              alt="Diagram contrasting parallel bagging with sequential boosting"
              caption="Figure 1: Bagging builds independent full trees on random samples and gives them an equal vote. Boosting builds stumps one after another on reweighted data and weights each vote by that stump's alpha."
              wide
            />
            <Figure
              name="concept-adaboost-rounds.png"
              alt="Four panels showing AdaBoost reweighting points over three rounds and the final combined boundary"
              caption="Figure 2: AdaBoost on a small made-up example, with point size showing each row's current weight. Rows a stump gets wrong are ringed and grow before the next round, and the final panel shows the weighted vote of 25 stumps forming a boundary no single stump could draw."
              wide
            />
            <Figure
              name="concept-adaboost-alpha.png"
              alt="Curve of alpha against a stump's weighted error"
              caption="Figure 3: A stump's alpha falls as its weighted error rises and reaches zero at an error of 0.5. A stump that does worse than chance would get a negative alpha, which amounts to flipping its vote."
            />
          </div>
        </section>

        <section className="assignment-section">
          <h3>Data Prep</h3>
          <p>
            AdaBoost is supervised, so it needs <strong>labelled</strong> data: every row carries the{' '}
            <em>Defended</em> or <em>Chased</em> answer it is learning to predict, and no
            second-innings information is used. It reuses the <strong>same disjoint 70/30 split</strong>{' '}
            as every other classifier, matched by match ID, with{' '}
            {boost ? `${results.train_rows.toLocaleString()} training and ${results.test_rows.toLocaleString()} testing matches` : 'the same training and testing matches'}.
            The sets must be disjoint because boosting can keep adding stumps until it fits its
            training rows very closely, so only matches it never saw can show whether it learned
            the game or the particular rows.
          </p>
          <p>
            scikit-learn&apos;s AdaBoost needs every input to be numeric. Eleven columns already are,
            but three are text in the cleaned data: the format (<em>ODI</em> or <em>T20</em>), the
            gender, and the toss decision (<em>bat</em> or <em>field</em>). These were converted with{' '}
            <strong>one-hot encoding</strong> using <em>pandas.get_dummies</em>, which replaces each
            text column with one 0/1 column per category, so a fifty-over match becomes 1 in{' '}
            <em>match_type_ODI</em> and 0 in <em>match_type_T20</em>. That gives{' '}
            {boost ? boost.n_features : 17} numeric inputs. No scaling was needed, because a stump
            only compares one column against a threshold. To choose settings without touching the
            test set, the training set was split once more into{' '}
            {boost ? boost.fit_rows.toLocaleString() : ''} rows for fitting and{' '}
            {boost ? boost.validation_rows.toLocaleString() : ''} rows for validation.
          </p>
          <div className="raw-clean-grid">
            <Figure
              name="adaboost-onehot-before.png"
              alt="Table image of three text columns before one-hot encoding"
              caption="Figure 4: The three categorical columns as they appear in the cleaned data. A stump cannot split on text such as ODI or field."
              wide
            />
            <Figure
              name="adaboost-onehot-after.png"
              alt="Table image of the same rows after one-hot encoding"
              caption="Figure 5: The same rows after one-hot encoding, with one 0/1 column for every category. Each row has exactly one 1 within each original column."
              wide
            />
            <Figure
              name="adaboost-train-sample.png"
              alt="Table image of the first rows of the AdaBoost training set"
              caption="Figure 6: The first rows of the AdaBoost training set, with the label in front and the one-hot columns at the end. These are the same matches as every other model's training set."
              wide
            />
            <Figure
              name="adaboost-test-sample.png"
              alt="Table image of the first rows of the AdaBoost testing set"
              caption="Figure 7: The first rows of the AdaBoost testing set. It stayed untouched until the number of rounds and the learning rate had been fixed."
              wide
            />
          </div>
          <DataLinks items={[
            { href: dataUrl('adaboost-train.csv'), label: 'AdaBoost training set, one-hot encoded (CSV)', download: true },
            { href: dataUrl('adaboost-test.csv'), label: 'AdaBoost testing set, one-hot encoded (CSV)', download: true },
            { href: dataUrl('cricsheet-matches-clean.csv'), label: 'Cleaned source data (CSV)', download: true },
            { href: dataUrl('cricsheet-matches-raw.csv'), label: 'Raw source data (CSV)', download: true },
            { href: 'https://cricsheet.org/downloads/', label: 'Original raw archives' },
          ]} />
        </section>

        <section className="assignment-section">
          <h3>Code</h3>
          <p>
            Written in Python with <em>scikit-learn</em>&apos;s <em>AdaBoostClassifier</em>, using a{' '}
            <em>DecisionTreeClassifier</em> with a maximum depth of 1 as the stump and the SAMME
            algorithm. The validation curves come from <em>staged_predict</em>, which scores the
            model after every round, and <em>pandas.get_dummies</em> performs the one-hot encoding.
            scikit-learn&apos;s SAMME defines a stump&apos;s weight as the full natural log of
            (1 − error) / error multiplied by the learning rate, which is twice the textbook alpha;
            doubling every vote does not change which class wins.
          </p>
          <CodeLinks items={[
            { file: 'regression_adaboost.py', label: 'regression_adaboost.py — linear and logistic regression, AdaBoost' },
            { file: 'concept_figures.py', label: 'concept_figures.py — overview diagrams' },
            { file: 'build_dataset.py', label: 'build_dataset.py — upstream data pipeline' },
          ]} />
        </section>

        <section className="assignment-section">
          <h3>Results</h3>
          {boost && treeA ? (
            <>
              <h4>Tuning the number of rounds and the learning rate</h4>
              <p>
                Five learning rates ({boost.learning_rates.join(', ')}) were each run for up to{' '}
                {boost.max_rounds} rounds on the fitting rows, and the validation accuracy was
                recorded after every single round. Figure 8 shows how accuracy changes as rounds are
                added. A high learning rate climbs quickly, passing 74 percent within a few rounds,
                while low learning rates climb slowly and need many more stumps to reach a similar
                level. The best validation accuracy, {percent(boost.chosen.val_accuracy)}, came at a
                learning rate of {boost.chosen.learning_rate} after {boost.chosen.n_estimators}{' '}
                rounds. A single validation split can flatter the setting it picks, so the chosen
                settings were checked with 5-fold cross-validation on the full training set, which
                gave a more sober {percent(boost.cv_accuracy)} (± {(boost.cv_std * 100).toFixed(1)}{' '}
                points). The model was then refitted on every training row with those settings and
                scored once on the test set.
              </p>
              <div className="analysis-figure-grid">
                <Figure
                  name="adaboost-validation-curve.png"
                  alt="Line chart of validation accuracy against number of rounds for five learning rates"
                  caption="Figure 8: Validation accuracy after every round for five learning rates, on a log scale of rounds, with the chosen setting starred. The curves rise steeply over the first few dozen rounds and then mostly level off."
                  wide
                />
                <Figure
                  name="adaboost-learning-rates.png"
                  alt="Bar chart of the best validation accuracy at each learning rate"
                  caption="Figure 9: The best validation accuracy each learning rate reached, and how many rounds it took. The spread between them is under two points, so the exact choice matters less than using enough rounds."
                />
                <Figure
                  name="adaboost-confusion-matrix.png"
                  alt="Confusion matrix for AdaBoost on the testing set"
                  caption={`Figure 10: The AdaBoost confusion matrix on the test set. It identifies ${percent(recallOf(boost.confusion_matrix, 0), 0)} of the totals that were chased down and ${percent(recallOf(boost.confusion_matrix, 1), 0)} of those that were defended.`}
                />
              </div>
              <div className="metric-strip">
                <div><span>Test accuracy</span><strong>{percent(boost.accuracy)}</strong></div>
                <div><span>Area under ROC curve</span><strong>{boost.roc_auc.toFixed(3)}</strong></div>
                <div><span>Training accuracy</span><strong>{percent(boost.train_accuracy)}</strong></div>
              </div>
              <p>
                The final model, {boost.chosen.n_estimators} stumps at a learning rate of{' '}
                {boost.chosen.learning_rate}, was right on {percent(boost.accuracy)} of the test
                matches, with an area under the ROC curve of {boost.roc_auc.toFixed(3)}. Its training
                accuracy of {percent(boost.train_accuracy)} is close to its test accuracy, so it has
                not overfitted, even with hundreds of rounds; stumps are so simple that each one adds
                very little capacity. The first stumps show the reweighting at work. The first splits
                on {boost.first_stumps[0].feature.toLowerCase()} at{' '}
                {boost.first_stumps[0].threshold}, with a weighted error of{' '}
                {boost.first_stumps[0].weighted_error.toFixed(3)} and a weight of{' '}
                {boost.first_stumps[0].alpha.toFixed(3)}. The second then turns to{' '}
                {boost.first_stumps[1].feature.toLowerCase()} at {boost.first_stumps[1].threshold},
                and the third to {boost.first_stumps[2].feature.toLowerCase()}, each concentrating on
                the matches the earlier stumps misjudged. The later stumps have higher errors and
                smaller weights, because the easy cases have already been handled.
              </p>
              <div className="table-wrap">
                <table className="results-table">
                  <thead>
                    <tr><th>Round</th><th>Question asked</th><th>Weighted error</th><th>Weight in the vote</th></tr>
                  </thead>
                  <tbody>
                    {boost.first_stumps.map((stump, index) => (
                      <tr key={index}>
                        <td>{index + 1}</td>
                        <td>{stump.feature} ≤ {stump.threshold}?</td>
                        <td>{stump.weighted_error.toFixed(3)}</td>
                        <td>{stump.alpha.toFixed(3)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <h4>Comparison with the Part 3 decision tree</h4>
              <p>
                The best decision tree from Part 3, Tree A, reached {percent(treeA.accuracy)} on the
                same test matches. AdaBoost reached {percent(boost.accuracy)}, so boosting did better
                by {boost.gain_over_tree_a_points.toFixed(1)} points, about{' '}
                {Math.round((boost.gain_over_tree_a_points / 100) * results.test_rows)} more matches
                called correctly out of {results.test_rows.toLocaleString()}. That is a real but modest
                gain. Tree A&apos;s three levels already capture the main pattern, a split on run rate
                followed by a split on the total, and the very first stumps here ask nearly the same
                questions. What boosting adds is hundreds of small corrections that soften the hard
                edges of a single tree. Among all the classifiers, logistic regression still finishes
                narrowly ahead.
              </p>
              <div className="analysis-figure-grid">
                <Figure
                  name="adaboost-feature-importance.png"
                  alt="Bar chart of feature importance across the boosted stumps"
                  caption="Figure 11: How much each measurement contributes across all the stumps, weighted by their votes. The total carries the most weight, followed by run rate, powerplay scoring rate and wickets lost."
                />
                <Figure
                  name="final-model-comparison.png"
                  alt="Bar chart of test accuracy for every classifier on the site"
                  caption="Figure 12: AdaBoost alongside every other classifier on the site, all scored on the same untouched test set. It edges past the best decision tree and finishes just behind logistic regression."
                />
              </div>
            </>
          ) : pending('the AdaBoost results')}
        </section>

        <section className="assignment-section">
          <h3>Conclusions</h3>
          <p>
            Combining hundreds of single questions about a first innings gives a slightly better
            forecast than one carefully grown tree, but only slightly. That small gap is informative
            in itself. It says that the main pattern deciding whether a total is defended is simple
            and is found almost immediately: how many runs were scored, and how fast. The later
            rounds refine the edges of that pattern, for example how many wickets fell and how much
            of the total came in boundaries, without changing its basic shape.
          </p>
          <p>
            Across every method tried so far, the best forecasts at the innings break land close to
            three correct calls in four, and they agree closely with one another. When very different
            methods reach the same ceiling, the limit is probably in the information rather than in
            the methods. Everything still unknown at the innings break, such as how the chasing side
            will bat, how the pitch will change and what the conditions will do in the evening,
            decides roughly a quarter of matches. For anyone following a match, that is a useful
            reminder that a strong first innings makes a win likely, not certain.
          </p>
        </section>
      </section>
    )
  }

  // ------------------------------------------------------ gradient boosting

  const renderGradientBoosting = () => {
    const results = part5
    const gb = results?.gradient_boosting
    const ada = part4?.adaboost
    const recallOf = (matrix, row) => matrix[row][row] / (matrix[row][0] + matrix[row][1])
    const correctOf = (matrix) => matrix[0][0] + matrix[1][1]
    const gap = gb && ada ? (gb.accuracy - ada.accuracy) * 100 : 0
    const gapMatches = gb && ada ? correctOf(gb.confusion_matrix) - correctOf(ada.confusion_matrix) : 0
    return (
      <section className="content-panel assignment-panel">
        <header className="assignment-heading">
          <span className="eyebrow">Supervised learning</span>
          <h2>Gradient Boosting</h2>
          <p>A forecast built as a running sum of small trees, each one correcting what is left.</p>
        </header>

        <section className="assignment-section">
          <h3>Overview</h3>
          <p>
            Gradient boosting builds its model as a <strong>running sum of small trees</strong>. It
            starts from a single constant prediction, the same for every row. A small tree is then
            fitted and a fraction of its output is added to the prediction; a second small tree is
            fitted and added in the same way, and so on for hundreds of rounds. No tree is ever
            changed after it has been added. The final model is simply the starting value plus the
            scaled outputs of every tree, and each tree only has to improve slightly on the sum of
            the ones before it.
          </p>
          <p>
            What each new tree is fitted to is the key idea. Training means making a{' '}
            <strong>loss</strong> as small as possible, where the loss measures how wrong the
            current predictions are. The fastest way to reduce a loss is to move each prediction in
            the direction in which the loss falls most steeply, which is the{' '}
            <strong>negative gradient</strong> of the loss with respect to that prediction. Each new
            tree is therefore fitted to the negative gradients, so adding it is one step of gradient
            descent taken by the whole model at once. For squared-error loss the negative gradient
            is exactly the <strong>ordinary residual</strong>, the actual value minus the current
            prediction, so the new tree is literally fitted to what the model still gets wrong, as
            Figure 1 shows. For a two-class problem like this one the loss is the log loss, and the
            negative gradient becomes the actual outcome (0 or 1) minus the predicted probability,
            which is the same idea of a residual in probability terms.
          </p>
          <p>
            The <strong>learning rate</strong> is the fraction of each tree that is added, a number
            between 0 and 1. A small learning rate takes small, cautious steps, so no single tree
            can pull the model far, but more trees are needed to reach the same fit. A large
            learning rate reaches a good fit in few trees but can overshoot. This is also why{' '}
            <strong>too many trees overfit</strong>. Every added tree lowers the error on the
            training rows, because that is what it was fitted to do. After the real pattern has been
            captured, the remaining residuals are mostly noise, and later trees start fitting that
            noise, so the error on rows the model has not seen stops falling and then rises again
            (Figure 2). The number of trees therefore has to be chosen on held-out data rather than
            pushed as high as possible. The difference from AdaBoost is in how the next tree is
            pointed at the mistakes: AdaBoost reweights the rows, while gradient boosting fits the
            next tree to the residuals directly, which works for any loss that has a gradient.
          </p>
          <div className="analysis-figure-grid">
            <Figure
              name="concept-gradient-boosting-sum.png"
              alt="Six panels showing a model built up from small trees fitted to residuals"
              caption="Figure 1: Gradient boosting on a small made-up example with squared-error loss. The top row shows the model after 0, 1 and 3 trees, the bottom row shows the residuals each new tree is fitted to, and the last panel shows the running sum of 30 trees following the data."
              wide
            />
            <Figure
              name="concept-learning-rate-overfitting.png"
              alt="Training and validation error against number of trees for a small and a large learning rate"
              caption="Figure 2: Training error keeps falling as trees are added, but validation error reaches a low point and then climbs again. With a large learning rate the low point arrives after far fewer trees, and the climb afterwards is steeper."
              wide
            />
          </div>
        </section>

        <section className="assignment-section">
          <h3>Data Prep</h3>
          <p>
            Gradient boosting is supervised, so it needs <strong>labelled</strong> data: every row
            carries the <em>Defended</em> or <em>Chased</em> answer the model is learning to
            predict. It uses the same question, the same matches and the{' '}
            <strong>same disjoint 70/30 split</strong> as every other classifier on this site,
            matched by match ID, with{' '}
            {results ? `${results.train_rows.toLocaleString()} training and ${results.test_rows.toLocaleString()} testing matches` : 'the same training and testing matches'}.
            The training set builds the model and the testing set measures it. They must be disjoint
            because a boosted model can keep adding trees until it fits its training rows almost
            perfectly, so only matches it never saw can show whether it learned the game or just
            those rows.
          </p>
          <p>
            The columns are the eleven numeric first-innings measurements (runs, wickets, fours,
            sixes, extras, powerplay runs and wickets, run rate, powerplay run rate, boundary share
            and dot-ball share) and three categorical ones: format, gender and toss decision. No
            second-innings column is used. scikit-learn&apos;s gradient boosting needs numbers, so
            the three categorical columns were <strong>one-hot encoded</strong> with{' '}
            <em>pandas.get_dummies</em>, giving one 0/1 column per category and{' '}
            {gb ? gb.n_features : 17} inputs in all. No scaling was applied, because a tree only
            compares one column against a threshold. To tune without touching the test set, the
            training set was divided once more into{' '}
            {gb ? gb.fit_rows.toLocaleString() : ''} fitting rows and{' '}
            {gb ? gb.validation_rows.toLocaleString() : ''} validation rows.
          </p>
          <div className="raw-clean-grid">
            <Figure
              name="gb-data-sample.png"
              alt="Table image of labelled, fully numeric rows used for gradient boosting"
              caption="Figure 3: A sample of the data used, with the label in front and the one-hot encoded columns at the end. Every input is a number and every row carries its outcome."
              wide
            />
            <Figure
              name="gb-train-sample.png"
              alt="Table image of the first rows of the gradient boosting training set"
              caption="Figure 4: The first rows of the training set. These are the same matches every other classifier on the site was trained on."
              wide
            />
            <Figure
              name="gb-test-sample.png"
              alt="Table image of the first rows of the gradient boosting testing set"
              caption="Figure 5: The first rows of the testing set. None of these match IDs appears in the training set, and the set was scored only once."
              wide
            />
          </div>
          <DataLinks items={[
            { href: dataUrl('gradient-boosting-train.csv'), label: 'Training set, one-hot encoded (CSV)', download: true },
            { href: dataUrl('gradient-boosting-test.csv'), label: 'Testing set, one-hot encoded (CSV)', download: true },
            { href: dataUrl('cricsheet-matches-clean.csv'), label: 'Cleaned source data (CSV)', download: true },
            { href: dataUrl('cricsheet-matches-raw.csv'), label: 'Raw source data (CSV)', download: true },
            { href: 'https://cricsheet.org/downloads/', label: 'Original raw archives' },
          ]} />
        </section>

        <section className="assignment-section">
          <h3>Code</h3>
          <p>
            Written in Python with <em>scikit-learn</em>&apos;s <em>GradientBoostingClassifier</em>.
            The validation curves come from <em>staged_predict_proba</em>, which returns the
            model&apos;s predictions after every added tree, scored with <em>log_loss</em>.{' '}
            <em>pandas.get_dummies</em> performs the one-hot encoding and <em>Matplotlib</em> draws
            the figures.
          </p>
          <CodeLinks items={[
            { file: 'gradient_xgboost.py', label: 'gradient_xgboost.py — gradient boosting and XGBoost' },
            { file: 'concept_figures.py', label: 'concept_figures.py — overview diagrams' },
            { file: 'regression_adaboost.py', label: 'regression_adaboost.py — shared one-hot encoding' },
            { file: 'build_dataset.py', label: 'build_dataset.py — upstream data pipeline' },
          ]} />
        </section>

        <section className="assignment-section">
          <h3>Results</h3>
          {gb && ada ? (
            <>
              <h4>Tuning the learning rate, the tree depth and the number of trees</h4>
              <p>
                Two settings were tuned together: {gb.learning_rates.length} learning rates (
                {gb.learning_rates.join(', ')}) and {gb.depths.length} tree depths (
                {gb.depths.join(', ')}), {gb.learning_rates.length * gb.depths.length} combinations
                in all. Each was fitted on the fitting rows for {gb.max_trees.toLocaleString()}{' '}
                trees, and the validation error was recorded after every single tree. The error
                used is the log loss, which measures how far the predicted probabilities are from
                what happened and, unlike accuracy, changes smoothly as trees are added. That gives
                a third tuned setting for free, the number of trees, read off as the low point of
                each curve.
              </p>
              <div className="analysis-figure-grid">
                <Figure
                  name="gb-validation-error.png"
                  alt="Validation log loss against number of trees for four learning rates"
                  caption={`Figure 6: Validation error as trees are added, for each learning rate at tree depth ${gb.chosen.max_depth}, with the low point of each curve marked. Lower learning rates follow the same path more slowly and need several times as many trees to reach the same error.`}
                  wide
                />
                <Figure
                  name="gb-validation-depth.png"
                  alt="Validation log loss against number of trees for four tree depths"
                  caption={`Figure 7: The same curves by tree depth, at a learning rate of ${gb.chosen.learning_rate}. Deeper trees reach their low point within a few dozen trees and then overfit sharply, while the shallowest trees keep improving for far longer.`}
                />
                <Figure
                  name="gb-tuning-grid.png"
                  alt="Grid of the lowest validation log loss for each depth and learning rate"
                  caption="Figure 8: The lowest validation error reached by each combination, and the number of trees at which it was reached. The chosen combination is outlined, and shallower trees do better across every learning rate."
                />
              </div>
              <p>
                The lowest validation error, {gb.chosen.val_log_loss.toFixed(4)}, came from trees of
                depth {gb.chosen.max_depth} at a learning rate of {gb.chosen.learning_rate} after{' '}
                {gb.chosen.n_estimators} trees, with a validation accuracy of{' '}
                {percent(gb.chosen.val_accuracy)}. Two patterns stand out in the grid. The whole
                grid is very flat, with every combination within{' '}
                {(Math.max(...gb.grid.map((cell) => cell.val_log_loss)) - gb.chosen.val_log_loss).toFixed(3)}{' '}
                of the best, so the
                result does not hinge on the exact settings. And shallow trees win: the best row is
                depth 1, where every tree asks a single question, exactly like the stumps in
                AdaBoost. Deeper trees can model how two measurements interact, but here that extra
                freedom was spent on noise.
              </p>
              <Figure
                name="gb-overfitting.png"
                alt="Training and validation log loss for the chosen settings and for deep trees with a fast learning rate"
                caption={`Figure 9: Fitting and validation error for the chosen settings (left) and for depth-${gb.overfit_example.max_depth} trees at a learning rate of ${gb.overfit_example.learning_rate} (right). On the right the fitting error falls almost to zero while the validation error climbs steeply, which is overfitting.`}
                wide
              />
              <p>
                Figure 9 shows why the number of trees cannot simply be set high. With trees of
                depth {gb.overfit_example.max_depth} and a learning rate of{' '}
                {gb.overfit_example.learning_rate}, validation error is lowest after only{' '}
                {gb.overfit_example.best_trees} trees, at{' '}
                {gb.overfit_example.best_val_log_loss.toFixed(3)}. By{' '}
                {gb.max_trees.toLocaleString()} trees the error on the fitting rows has fallen to{' '}
                {gb.overfit_example.final_train_log_loss.toFixed(3)}, meaning the model reproduces
                those matches almost perfectly, while the validation error has roughly doubled to{' '}
                {gb.overfit_example.final_val_log_loss.toFixed(2)}. The chosen settings barely
                overfit at all, because single-question trees add very little capacity per round.
              </p>

              <h4>Final model on the test set</h4>
              <p>
                The chosen settings were checked with 5-fold cross-validation on the full training
                set, which gave {percent(gb.cv_accuracy)} (± {(gb.cv_std * 100).toFixed(1)} points).
                The model was then refitted on every training row and scored once on the test set.
              </p>
              <div className="metric-strip">
                <div><span>Test accuracy</span><strong>{percent(gb.accuracy)}</strong></div>
                <div><span>Area under ROC curve</span><strong>{gb.roc_auc.toFixed(3)}</strong></div>
                <div><span>Training accuracy</span><strong>{percent(gb.train_accuracy)}</strong></div>
              </div>
              <div className="analysis-figure-grid">
                <Figure
                  name="gb-confusion-matrix.png"
                  alt="Confusion matrix for gradient boosting on the testing set"
                  caption={`Figure 10: The gradient boosting confusion matrix on the test set. It identifies ${percent(recallOf(gb.confusion_matrix, 0), 0)} of the totals that were chased down and ${percent(recallOf(gb.confusion_matrix, 1), 0)} of those that were defended.`}
                />
                <Figure
                  name="gb-vs-adaboost.png"
                  alt="Bar charts comparing gradient boosting with AdaBoost on accuracy and area under the ROC curve"
                  caption="Figure 11: Gradient boosting beside the AdaBoost model from Part 4, on the same test matches. The two are almost level on accuracy, and gradient boosting is slightly ahead on area under the ROC curve."
                />
              </div>
              <p>
                Gradient boosting was right on {percent(gb.accuracy)} of the{' '}
                {results.test_rows.toLocaleString()} test matches, against{' '}
                {percent(results.majority_class_baseline)} for always guessing the more common
                outcome. Its training accuracy of {percent(gb.train_accuracy)} is close to its test
                accuracy, so the chosen model has not overfitted.
              </p>

              <h4>Comparison with AdaBoost</h4>
              <p>
                AdaBoost reached {percent(ada.accuracy)} on the same test matches, so gradient
                boosting finished {Math.abs(gap).toFixed(1)} points{' '}
                {gap >= 0 ? 'ahead' : 'behind'}, a difference of {Math.abs(gapMatches)} matches out
                of {results.test_rows.toLocaleString()}. That is far too small to call either one
                better at picking the winner. On the area under the ROC curve, which scores how well
                the predicted probabilities rank the matches rather than only whether each call was
                right, gradient boosting is slightly ahead, {gb.roc_auc.toFixed(3)} against{' '}
                {ada.roc_auc.toFixed(3)}. The two arrive at nearly the same place by different
                routes: both ended up as a few hundred single-question trees, AdaBoost steering each
                one by reweighting the matches and gradient boosting by fitting each one to the
                remaining error. Both also lean on the same measurements. In the gradient boosting
                model, {Object.keys(gb.importance)[0].toLowerCase()} accounts for{' '}
                {percent(Object.values(gb.importance)[0], 0)} of the total importance,{' '}
                {Object.keys(gb.importance)[1].toLowerCase()} for{' '}
                {percent(Object.values(gb.importance)[1], 0)} and{' '}
                {Object.keys(gb.importance)[2].toLowerCase()} for{' '}
                {percent(Object.values(gb.importance)[2], 0)}.
              </p>
            </>
          ) : pending('the gradient boosting results')}
        </section>

        <section className="assignment-section">
          <h3>Conclusions</h3>
          <p>
            A more flexible way of combining small rules did not produce a better forecast of
            whether a total would be defended. Given the freedom to use deeper rules that combine
            several measurements at once, the evidence preferred the simplest rules available, each
            asking one question about the innings. That says something about the game: the link
            between a first innings and the result is made of a few broad tendencies, mainly how
            many runs were scored, how fast, and how many wickets it cost, and those tendencies add
            up rather than interacting in complicated ways.
          </p>
          <p>
            The same pattern appeared when the forecast was allowed to keep refining itself. Past a
            certain point, more refinement only memorised the particular matches it had been shown
            and became worse at judging new ones. For anyone weighing up a match at the innings
            break, the practical lesson is that a short list of plain facts about the first innings
            carries nearly all of the usable signal, and that elaborate reasoning on top of those
            facts is more likely to mislead than to help.
          </p>
        </section>
      </section>
    )
  }

  // ---------------------------------------------------------------- xgboost

  const renderXGBoost = () => {
    const results = part5
    const xg = results?.xgboost
    const gb = results?.gradient_boosting
    const table = results?.comparison
    const recallOf = (matrix, row) => matrix[row][row] / (matrix[row][0] + matrix[row][1])
    const best = table?.[0]
    const second = table?.[1]
    const last = table?.[table.length - 1]
    const xgRank = table ? table.findIndex((row) => row.model === 'XGBoost') + 1 : 0
    const importance = xg ? Object.entries(xg.importance) : []
    return (
      <section className="content-panel assignment-panel">
        <header className="assignment-heading">
          <span className="eyebrow">Supervised learning</span>
          <h2>XGBoost</h2>
          <p>Gradient boosting with a built-in penalty for complexity, and a rule for when to stop.</p>
        </header>

        <section className="assignment-section">
          <h3>Overview</h3>
          <p>
            XGBoost, short for extreme gradient boosting, is gradient boosting with several
            additions, and the most important is a <strong>regularised objective</strong>. Plain
            gradient boosting only tries to reduce the loss. XGBoost reduces the loss{' '}
            <em>plus</em> a penalty on how complicated each tree is: objective = loss + gamma × (the
            number of leaves) + ½ × lambda × (the sum of the squared leaf weights). The leaf weight
            is the value a leaf adds to the prediction. <strong>Gamma</strong> charges a fixed price
            for every leaf, so a split is only kept if it reduces the loss by more than gamma;
            otherwise it is pruned away. <strong>Lambda</strong> penalises large leaf weights, which
            shrinks every leaf&apos;s value towards zero and shrinks leaves containing few rows the
            most, since those are the least trustworthy.
          </p>
          <p>
            Both penalties sit inside the formulas XGBoost uses to grow a tree. Where gradient
            boosting uses only the gradient of the loss, XGBoost also uses its curvature, so for
            each leaf it knows the total gradient G and the total curvature H of the rows inside it.
            The best weight for the leaf is then −G / (H + lambda), and the gain from a split is
            half the improvement in G² / (H + lambda) across the two children, minus gamma. A larger
            lambda makes every weight smaller, and a larger gamma makes fewer splits worth making,
            as Figure 1 shows. The penalties therefore act while the tree is being built, rather
            than being applied to a finished tree afterwards.
          </p>
          <p>
            The second addition used here is <strong>early stopping</strong>. Instead of fixing the
            number of trees in advance, the model is given a validation set that it does not train
            on, and after every round it measures its loss on that set. When the validation loss
            has failed to improve for a set number of rounds, called the patience, training stops
            and the model from the best round is kept (Figure 2). This chooses the number of trees
            automatically and guards against the overfitting seen on the Gradient Boosting tab.
            XGBoost also adds practical features: each tree can be grown on a random sample of the
            rows and columns, which reduces overfitting further, split points are found from
            histograms of the data, which makes training fast, and missing values are handled
            without any preparation.
          </p>
          <div className="analysis-figure-grid">
            <Figure
              name="concept-xgboost-regularisation.png"
              alt="Left, leaf weight shrinking as lambda grows; right, splits kept or pruned against a gamma threshold"
              caption="Figure 1: The two penalties in XGBoost's objective. Left, a larger lambda shrinks leaf weights, and leaves with few rows shrink fastest; right, a split is only kept when the loss it removes is greater than gamma."
              wide
            />
            <Figure
              name="concept-early-stopping.png"
              alt="Training and validation loss by round with the best round and the stopping point marked"
              caption="Figure 2: Early stopping on an illustrative example. Training loss keeps falling, but once the validation loss has gone a set number of rounds without improving, training stops and the model from the best round is kept."
            />
          </div>
        </section>

        <section className="assignment-section">
          <h3>Data Prep</h3>
          <p>
            XGBoost is supervised, so it needs <strong>labelled</strong> data, and it needs every
            input to be <strong>numeric</strong>. The label is the same <em>Defended</em> or{' '}
            <em>Chased</em> outcome used throughout, stored as 1 and 0. Eleven of the fourteen
            columns are already numbers. The other three, format, gender and toss decision, are
            text in the cleaned data, so they were turned into numbers by{' '}
            <strong>one-hot encoding</strong> with <em>pandas.get_dummies</em>: each text column is
            replaced by one 0/1 column per category, as Figures 3 and 4 show. A twenty-over match
            becomes a 0 in <em>match_type_ODI</em> and a 1 in <em>match_type_T20</em>. One-hot
            encoding was used rather than numbering the categories 1, 2, 3 because these categories
            have no order. The result is {xg ? xg.n_features : 17} numeric inputs.
          </p>
          <p>
            The <strong>same disjoint 70/30 split</strong> as every other model is used, with{' '}
            {results ? `${results.train_rows.toLocaleString()} training and ${results.test_rows.toLocaleString()} testing matches` : 'the same training and testing matches'},
            matched by match ID. Early stopping needs a third set, because the rows used to decide
            when to stop must not be the rows the trees are grown on, and must not be the test rows
            either. The training set was therefore divided into a <strong>fitting set</strong> of{' '}
            {xg ? xg.fit_rows.toLocaleString() : ''} matches (75 percent) and a{' '}
            <strong>validation set</strong> of {xg ? xg.validation_rows.toLocaleString() : ''}{' '}
            matches (25 percent), stratified so both keep the same balance of outcomes. All three
            sets are disjoint. That matters twice over here: a model scored on rows it trained on
            reports memory rather than skill, and a test set that had also been used to decide when
            to stop would no longer be an honest final check.
          </p>
          <div className="raw-clean-grid">
            <Figure
              name="xgb-onehot-before.png"
              alt="Table image of three categorical text columns before encoding"
              caption="Figure 3: The three categorical columns as stored in the cleaned data. XGBoost cannot use text such as ODI, female or field directly."
              wide
            />
            <Figure
              name="xgb-onehot-after.png"
              alt="Table image of the same rows after one-hot encoding"
              caption="Figure 4: The same rows after one-hot encoding. Each category has its own 0/1 column, and every row has exactly one 1 for each original column."
              wide
            />
            <Figure
              name="xgb-fit-sample.png"
              alt="Table image of the first rows of the XGBoost fitting set"
              caption="Figure 5: The first rows of the fitting set, the part of the training set the trees are grown on during tuning. The label is in front and the one-hot columns are at the end."
              wide
            />
            <Figure
              name="xgb-validation-sample.png"
              alt="Table image of the first rows of the XGBoost validation set"
              caption="Figure 6: The first rows of the validation set, used for early stopping and for comparing settings. No tree is ever grown on these rows during tuning."
              wide
            />
            <Figure
              name="xgb-test-sample.png"
              alt="Table image of the first rows of the XGBoost testing set"
              caption="Figure 7: The first rows of the testing set. It played no part in fitting, early stopping or tuning, and was scored once at the end."
              wide
            />
          </div>
          <DataLinks items={[
            { href: dataUrl('xgboost-fit.csv'), label: 'Fitting set (CSV)', download: true },
            { href: dataUrl('xgboost-validation.csv'), label: 'Validation set (CSV)', download: true },
            { href: dataUrl('xgboost-test.csv'), label: 'Testing set (CSV)', download: true },
            { href: dataUrl('cricsheet-matches-clean.csv'), label: 'Cleaned source data (CSV)', download: true },
            { href: dataUrl('cricsheet-matches-raw.csv'), label: 'Raw source data (CSV)', download: true },
            { href: 'https://cricsheet.org/downloads/', label: 'Original raw archives' },
          ]} />
        </section>

        <section className="assignment-section">
          <h3>Code</h3>
          <p>
            Written in Python with the <em>xgboost</em> package
            {results ? ` (version ${results.xgboost_version})` : ''}, using its{' '}
            <em>XGBClassifier</em>. Early stopping is switched on with{' '}
            <em>early_stopping_rounds</em> and an <em>eval_set</em> holding the validation rows, and
            the loss after every round is read back with <em>evals_result</em>.{' '}
            <em>pandas.get_dummies</em> performs the one-hot encoding, and <em>scikit-learn</em>{' '}
            provides the splits and the evaluation measures.
          </p>
          <CodeLinks items={[
            { file: 'gradient_xgboost.py', label: 'gradient_xgboost.py — gradient boosting and XGBoost' },
            { file: 'concept_figures.py', label: 'concept_figures.py — overview diagrams' },
            { file: 'regression_adaboost.py', label: 'regression_adaboost.py — shared one-hot encoding' },
            { file: 'build_dataset.py', label: 'build_dataset.py — upstream data pipeline' },
          ]} />
        </section>

        <section className="assignment-section">
          <h3>Results</h3>
          {xg && gb && table ? (
            <>
              <h4>Early stopping and tuning</h4>
              <p>
                Every model was allowed up to {xg.max_rounds.toLocaleString()} rounds and stopped
                when the validation log loss had not improved for {xg.patience} rounds in a row.
                Tuning was done in two stages, always on the validation set. The first stage tried{' '}
                {xg.depths.length} tree depths ({xg.depths.join(', ')}) with{' '}
                {xg.learning_rates.length} learning rates ({xg.learning_rates.join(', ')}). The
                second stage kept the best of those and tried {xg.lambdas.length} values of lambda (
                {xg.lambdas.join(', ')}) with {xg.gammas.length} values of gamma (
                {xg.gammas.join(', ')}), the two penalties in the regularised objective. In each
                stage the setting with the highest validation accuracy at its early-stopped round
                was kept, with ties going to the lower validation loss.
              </p>
              <Figure
                name="xgb-early-stopping.png"
                alt="Loss and accuracy by boosting round on fitting and validation rows, with the best round marked"
                caption={`Figure 8: Early stopping for the chosen settings. The validation loss was lowest at round ${xg.chosen.rounds}; training continued for ${xg.patience} more rounds without improvement, shown shaded, and stopped at round ${xg.chosen.stopped_at}.`}
                wide
              />
              <div className="analysis-figure-grid">
                <Figure
                  name="xgb-tuning-depth-rate.png"
                  alt="Grid of validation accuracy by tree depth and learning rate"
                  caption="Figure 9: How validation accuracy changes with tree depth and learning rate, with the early-stopped number of rounds in each cell and the chosen cell outlined. Lower learning rates need many more rounds, and the deepest trees do worst."
                />
                <Figure
                  name="xgb-tuning-regularisation.png"
                  alt="Grid of validation accuracy by lambda and gamma with average leaves per tree"
                  caption="Figure 10: How validation accuracy changes with the two penalties, with the average number of leaves per tree in each cell. Raising gamma prunes leaves away, visible in the right-hand column, without improving accuracy."
                />
              </div>
              <p>
                Validation accuracy moved within a narrow band in the first stage, from{' '}
                {percent(xg.stage1_accuracy_range[0])} to {percent(xg.stage1_accuracy_range[1])}.
                The best was a tree depth of {xg.chosen.max_depth} at a learning rate of{' '}
                {xg.chosen.learning_rate}. The second stage kept lambda = {xg.chosen.reg_lambda} and
                gamma = {xg.chosen.gamma}, giving a validation accuracy of{' '}
                {percent(xg.chosen.val_accuracy)}. The penalties behaved as the theory says: at the
                chosen lambda, raising gamma from {xg.gammas[0]} to{' '}
                {xg.gammas[xg.gammas.length - 1]} cut the average tree from{' '}
                {xg.leaves_no_gamma.toFixed(1)} leaves to {xg.leaves_max_gamma.toFixed(1)}. But the
                smaller trees were not more accurate, because trees of depth{' '}
                {xg.chosen.max_depth} have at most {2 ** xg.chosen.max_depth} leaves and are already
                simple. For the chosen settings, early stopping found the best round at{' '}
                {xg.chosen.rounds} and halted at {xg.chosen.stopped_at}, out of a possible{' '}
                {xg.max_rounds.toLocaleString()}.
              </p>

              <h4>Final model on the test set</h4>
              <p>
                With the settings fixed and the number of rounds set to the early-stopped{' '}
                {xg.chosen.rounds}, 5-fold cross-validation on the full training set gave{' '}
                {percent(xg.cv_accuracy)} (± {(xg.cv_std * 100).toFixed(1)} points). The model was
                then refitted on the whole training set, fitting and validation rows together, and
                scored once on the test set.
              </p>
              <div className="metric-strip">
                <div><span>Test accuracy</span><strong>{percent(xg.accuracy)}</strong></div>
                <div><span>Area under ROC curve</span><strong>{xg.roc_auc.toFixed(3)}</strong></div>
                <div><span>Training accuracy</span><strong>{percent(xg.train_accuracy)}</strong></div>
              </div>
              <div className="analysis-figure-grid">
                <Figure
                  name="xgb-confusion-matrix.png"
                  alt="Confusion matrix for XGBoost on the testing set"
                  caption={`Figure 11: The XGBoost confusion matrix on the test set. It identifies ${percent(recallOf(xg.confusion_matrix, 0), 0)} of the totals that were chased down and ${percent(recallOf(xg.confusion_matrix, 1), 0)} of those that were defended.`}
                />
                <Figure
                  name="xgb-feature-importance.png"
                  alt="Bar chart of XGBoost feature importance by share of total gain"
                  caption={`Figure 12: Feature importance, measured as each input's share of the total loss reduction across all splits. ${importance[0][0]} contributes the most, followed by ${importance[1][0].toLowerCase()}, ${importance[2][0].toLowerCase()} and ${importance[3][0].toLowerCase()}.`}
                />
              </div>
              <p>
                XGBoost was right on {percent(xg.accuracy)} of the test matches, with an area under
                the ROC curve of {xg.roc_auc.toFixed(3)}. The feature importance plot gives the same
                picture as every earlier model. {importance[0][0]} ({percent(importance[0][1], 0)})
                and {importance[1][0].toLowerCase()} ({percent(importance[1][1], 0)}) carry more
                than half of the total between them, {importance[2][0].toLowerCase()} and{' '}
                {importance[3][0].toLowerCase()} add about{' '}
                {percent(importance[2][1] + importance[3][1], 0)} more, and the powerplay, format,
                gender and toss columns contribute almost nothing once those are known. Against
                plain gradient boosting, XGBoost finished at {percent(xg.accuracy)} to{' '}
                {percent(gb.accuracy)}, a difference of{' '}
                {Math.abs(table.find((row) => row.model === 'XGBoost').correct - table.find((row) => row.model === 'Gradient boosting').correct)}{' '}
                matches.
              </p>

              <h4>Every supervised model on the same test set</h4>
              <p>
                The table below puts every classifier built on this site side by side. All of them
                answer the same question, were trained on the same{' '}
                {results.train_rows.toLocaleString()} matches and were scored once on the same{' '}
                {results.test_rows.toLocaleString()} untouched test matches.
              </p>
              <div className="table-wrap">
                <table className="results-table comparison-table">
                  <thead>
                    <tr>
                      <th>Rank</th><th>Model</th><th>Part</th><th>Test accuracy</th>
                      <th>Correct of {results.test_rows.toLocaleString()}</th>
                      <th>ROC AUC</th><th>Chased found</th><th>Defended found</th>
                    </tr>
                  </thead>
                  <tbody>
                    {table.map((row, index) => (
                      <tr key={row.model} className={index === 0 ? 'best-row' : undefined}>
                        <td>{index + 1}</td>
                        <td>{row.model}</td>
                        <td>{row.part}</td>
                        <td>{percent(row.accuracy)}</td>
                        <td>{row.correct.toLocaleString()}</td>
                        <td>{row.roc_auc.toFixed(3)}</td>
                        <td>{percent(row.chased_recall, 0)}</td>
                        <td>{percent(row.defended_recall, 0)}</td>
                      </tr>
                    ))}
                    <tr>
                      <td>—</td><td>Always guess the more common outcome</td><td>—</td>
                      <td>{percent(results.majority_class_baseline)}</td>
                      <td>{Math.round(results.majority_class_baseline * results.test_rows).toLocaleString()}</td>
                      <td>0.500</td><td>100%</td><td>0%</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <Figure
                name="final-model-comparison.png"
                alt="Bar chart of test accuracy for every supervised classifier on the site"
                caption="Figure 13: The same comparison as a chart, coloured by the part of the project each model came from. Every model clears the majority-class baseline by a wide margin, and the top four sit within one point of each other."
                wide
              />
              <p>
                <strong>{best.model}</strong> did best, at {percent(best.accuracy)}. It finished{' '}
                {((best.accuracy - second.accuracy) * 100).toFixed(1)} points ahead of the
                runner-up, {second.model}, which is {best.correct - second.correct} more matches
                called correctly out of {results.test_rows.toLocaleString()}, and{' '}
                {((best.accuracy - last.accuracy) * 100).toFixed(1)} points ahead of the weakest
                model, {last.model}. XGBoost placed {xgRank === 1 ? 'first' : xgRank === 2 ? 'second' : xgRank === 3 ? 'third' : `${xgRank}th`}.
                The three boosted models are separated by only{' '}
                {Math.max(...table.filter((row) => ['AdaBoost', 'Gradient boosting', 'XGBoost'].includes(row.model)).map((row) => row.correct)) - Math.min(...table.filter((row) => ['AdaBoost', 'Gradient boosting', 'XGBoost'].includes(row.model)).map((row) => row.correct))}{' '}
                matches, which is well inside what a different random split would change, so they
                are best described as tied. The lead of logistic regression is also small, but it
                holds on the area under the ROC curve as well, where it has the highest value in the
                table. The most likely explanation is that the pattern in this data is close to
                additive: more runs and a higher scoring rate each push the odds the same way,
                whatever the other measurements are. A model that assumes exactly that shape has
                less to learn than models that must discover it from hundreds of trees. The linear
                regression on the Regression tab is not in this table because it predicts a number,
                the final total, rather than a class.
              </p>
            </>
          ) : pending('the XGBoost results')}
        </section>

        <section className="assignment-section">
          <h3>Conclusions</h3>
          <p>
            The most capable forecasting tool used in this project did not beat the simplest good
            one. Given every advantage, including a penalty against needless complexity and a rule
            for stopping at the right moment, it reached the same level as everything else: roughly
            three results in four called correctly at the innings break. When tools this different
            all stop at the same place, the limit lies in the information rather than in the tools.
            What is known when the first innings ends is enough to call most matches and not enough
            to call the rest.
          </p>
          <p>
            What it relied on is as useful as how well it did. Four plain facts about the first
            innings, the total, the scoring rate, the wickets lost and the share of balls not scored
            from, carried almost all of the weight. The toss, the format, the powerplay and whether
            the match was a men&apos;s or women&apos;s fixture added almost nothing once those were
            known. For a captain, a coach or a commentator judging a total at the halfway point,
            that is a short and practical checklist: how many, how quickly, how many wickets down,
            and how many balls were wasted.
          </p>
        </section>
      </section>
    )
  }

  // ------------------------------------------------------------ conclusions

  const renderConclusions = () => (
    <section className="content-panel">
      <header className="assignment-heading">
        <span className="eyebrow">What it all means</span>
        <h2>Conclusions</h2>
        <p>What more than six thousand completed matches say about how cricket is decided.</p>
      </header>

      <div className="text-block">
        <p>{conclusionParagraphs[0]}</p>
      </div>
      <div className="story-figures">
        <Figure
          name="story-toss.png"
          alt="Bar chart showing the toss winner won about half of all matches whichever choice was made"
          caption="The side that won the toss won the match almost exactly half the time, whether it chose to bat or to field. The dashed line marks what a coin flip would give."
        />
      </div>

      <div className="text-block">
        <p>{conclusionParagraphs[1]}</p>
      </div>
      <div className="story-figures">
        <Figure
          name="story-safe-total.png"
          alt="Bar charts of how often first-innings totals of different sizes were defended in each format"
          caption="How often a first-innings total held up, by its size, in each format. The chance of defending a total climbs steadily with every extra band of runs, with no single safe number."
        />
      </div>

      <div className="text-block">
        {conclusionParagraphs.slice(2, 5).map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
      </div>
      <div className="story-figures">
        <Figure
          name="story-forecast.png"
          alt="Two grids of one hundred dots comparing a blind guess with a forecast from the first innings"
          caption="Each dot is one match out of a hundred, and filled dots are results called correctly. A blind guess gets about half right, while using the first innings gets about three in four."
        />
      </div>

      <div className="text-block">
        {conclusionParagraphs.slice(5).map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
      </div>
      <div className="intro-gallery">
        <figure className="intro-figure">
          <img src={trophyPhoto} alt="A cricket team celebrating with a trophy amid confetti after winning a final" />
          <figcaption>
            Trophies are won across a whole match rather than at the toss.
            The long record shows that what a side does with the bat and ball decides far more than the coin.
          </figcaption>
        </figure>
        <figure className="intro-figure">
          <img src={batterPhoto} alt="A batter in helmet and pads walking on a cricket field" />
          <figcaption>
            About one match in four still finishes against what the first innings suggested.
            That remainder is the part of the sport that no amount of evidence removes.
          </figcaption>
        </figure>
      </div>
    </section>
  )

  // --------------------------------------------------------------- about me

  const renderAboutMe = () => (
    <section className="content-panel">
      <header className="assignment-heading">
        <span className="eyebrow">About</span>
        <h2>About Me</h2>
        <p>Who built this, and how it was put together.</p>
      </header>
      <div className="text-block">
        {aboutMe.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
      </div>
      <div className="model-section-block">
        <h4>How to reproduce everything on this site</h4>
        <ol>
          <li>Install the Python packages listed in <code>requirements.txt</code>.</li>
          <li>Run <code>build_dataset.py</code> to download the archives, call both APIs and write the raw and cleaned files. Add <code>--from-raw</code> to re-clean the published raw file instead of downloading, and <code>--skip-weather</code> to keep the published weather file.</li>
          <li>Run <code>eda_cricket.py</code> for the exploratory figures.</li>
          <li>Run <code>concept_figures.py</code> for the explanatory diagrams in the Overview sections.</li>
          <li>Run <code>clustering_pca.py</code> for the clustering, PCA and SVD results.</li>
          <li>Run <code>supervised_models.py</code> for the Naive Bayes and Decision Tree results.</li>
          <li>Run <code>regression_adaboost.py</code> for the linear regression, logistic regression and AdaBoost results.</li>
          <li>Run <code>gradient_xgboost.py</code> for the gradient boosting and XGBoost results and the final comparison of every model.</li>
          <li>Run <code>story_figures.py</code> for the plain-language charts on the Conclusions tab.</li>
        </ol>
      </div>
      <CodeLinks items={[
        { file: 'build_dataset.py', label: 'build_dataset.py' },
        { file: 'eda_cricket.py', label: 'eda_cricket.py' },
        { file: 'concept_figures.py', label: 'concept_figures.py' },
        { file: 'clustering_pca.py', label: 'clustering_pca.py' },
        { file: 'supervised_models.py', label: 'supervised_models.py' },
        { file: 'regression_adaboost.py', label: 'regression_adaboost.py' },
        { file: 'gradient_xgboost.py', label: 'gradient_xgboost.py' },
        { file: 'story_figures.py', label: 'story_figures.py' },
        { file: 'plot_style.py', label: 'plot_style.py' },
      ]} />
    </section>
  )

  const renderTab = () => {
    switch (activeTab) {
      case 'Introduction': return renderIntroduction()
      case 'DataPrep_EDA': return renderDataPrep()
      case 'Clustering': return renderClustering()
      case 'PCA': return renderPca()
      case 'NaiveBayes': return renderNaiveBayes()
      case 'DecTrees': return renderDecisionTrees()
      case 'Regression': return renderRegression()
      case 'AdaBoost': return renderAdaBoost()
      case 'GradientBoosting': return renderGradientBoosting()
      case 'XGBoost': return renderXGBoost()
      case 'Conclusions': return renderConclusions()
      case 'About Me': return renderAboutMe()
      default: return renderIntroduction()
    }
  }

  return (
    <div className="page-shell sidebar-layout">
      <aside className="sidebar">
        <div className="brand-wrap">
          <div className="brand-mark">CR</div>
          <span>Cricket Analytics Project</span>
        </div>
        <nav className="tab-nav" aria-label="Project navigation">
          {tabs.map((tab) => (
            <a
              key={tab}
              href={tabHref(tab)}
              className={activeTab === tab ? 'tab-button active' : 'tab-button'}
              aria-current={activeTab === tab ? 'page' : undefined}
            >
              {tab}
            </a>
          ))}
        </nav>
      </aside>
      <main className="content-wrap">{renderTab()}</main>
    </div>
  )
}

export default App
