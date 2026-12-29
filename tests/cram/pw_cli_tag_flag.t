--tag collects tags, and works together with --only

  $ "$PYTHON" "$TESTDIR/_demo_pw_cli.py" --browser firefox --only alpha --tag RI-01 quadrant:Q1 | grep -E "^(only|tag)="
  only=('alpha',)
  tag=('RI-01', 'quadrant:Q1')
