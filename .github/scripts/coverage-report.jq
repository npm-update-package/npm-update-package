def percent: "\(.)%";

def change($baseline):
  ((. - $baseline) * 100 | round / 100) as $delta
  | if $delta > 0 then "+\($delta) pp" else "\($delta) pp" end;

$current[0] as $report
| $baseline[0] as $previous
| ($previous != null and $report.environment == $previous.environment) as $comparable
| "## Test coverage",
  "",
  (if $comparable then
    "| Metric | Current | Base (`\($previous.commit[0:7])`) | Change |",
    "| --- | ---: | ---: | ---: |"
  else
    "| Metric | Current |",
    "| --- | ---: |"
  end),
  (["lines", "branches", "functions"][] as $metric
    | (($metric[0:1] | ascii_upcase) + $metric[1:]) as $label
    | $report.metrics[$metric] as $value
    | if $comparable then
        $previous.metrics[$metric] as $base
        | "| \($label) | \($value | percent) | \($base | percent) | \($value | change($base)) |"
      else
        "| \($label) | \($value | percent) |"
      end),
  "",
  "Measured with Node.js \($report.environment.node) and c8 \($report.environment.c8).",
  (if $pr and ($comparable | not) then "No comparable coverage is available for the base commit." else empty end)
