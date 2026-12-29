--tag collects tags, and works together with --only

  $ touch driver
  $ "$PYTHON" "$TESTDIR/_demo_cli.py" --browser chrome --driver-path driver --only alpha --tag RI-01 quadrant:Q1 | grep -E "^(only|tag)="
  only=('alpha',)
  tag=('RI-01', 'quadrant:Q1')
