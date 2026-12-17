at_most <- function(limit) {
  force(limit)
  above_limit <- function(x) x > limit
  Negate("above_limit")
}
