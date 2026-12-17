library(numDeriv)
samples <- list(missing=NA_real_, low=1, high=3, invalid=Inf)
usable <- Filter(is.finite, samples)
derivative <- function(z) grad(function(x) x^3, z)
slopes <- lapply(usable, derivative)
steep <- function(z) z > 10
stopifnot(identical(Position("steep", slopes), 2L))
print(round(Find("steep", slopes), 6))
