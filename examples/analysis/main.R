source("R/helpers.R")
observations <- read.csv("data/observations.csv")
slopes <- vapply(observations$x, slope, numeric(1))
result <- abind::abind(matrix(observations$x, ncol = 1),
                       matrix(slopes, ncol = 1), along = 2)
print(round(result, 6))
