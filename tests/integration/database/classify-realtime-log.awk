# Emit only categories and counts, never raw container log contents.
{
  line = tolower($0)
  if (line !~ /error|failed|exception/) next
  if (line ~ /invalid jwt|expired token|jwt.*expired|unauthoriz|permission denied|42501/) category = "authorization"
  else if (line ~ /replication|logical decoding|wal sender|replication slot/) category = "replication_or_wal"
  else if (line ~ /postgres_changes|subscription/) category = "postgres_changes_subscription"
  else if (line ~ /database|postgres|connection refused|connect timeout/) category = "database_or_connectivity"
  else if (line ~ /socket.*clos|channel.*clos|websocket.*clos|client.*disconnect/) category = "socket_or_channel_close"
  else category = "unclassified"
  severity = (line ~ /\[error\]|"level"[[:space:]]*:[[:space:]]*"error"|^error[[:space:]:]/) ? "error_marker" : "keyword_only"
  classified[severity, category]++
  count++
}
END {
  for (key in classified) {
    split(key, parts, SUBSEP)
    printf "%s\t%s\t%d\n", parts[1], parts[2], classified[key]
  }
  printf "total_keyword_matches\t%d\n", count
}
