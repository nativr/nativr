# Independent calibration probe for the public, one-sided cor.test result.
# Run manually with the pinned GNU R oracle. No production dependency.
set.seed(139L)
sizes <- c(10:25, 30, 35, 40, 50, 60, 80, 100, 200)
samples <- do.call(rbind, lapply(sizes, function(n) {
  x <- seq_len(n)
  do.call(rbind, lapply(seq_len(50), function(i) {
    y <- sample(x)
    distance <- sum((x - y)^2)
    z <- ((distance + 1) * 6 / (n * (n^2 - 1)) - 1) * sqrt(n - 1)
    p <- cor.test(x, y, method = "spearman", alternative = "greater")$p.value
    c(n, z, p)
  }))
}))

# Remove the continuity-corrected normal term and the common odd factor.
# Fit an even polynomial in z with coefficients varying by inverse sample size.
n <- samples[, 1]
z <- samples[, 2]
p <- samples[, 3]
use <- abs(z) > .01 & p > 0 & p < 1
response <- (p - pnorm(z)) * exp(z^2 / 2) * n / z
design <- do.call(cbind, lapply(0:3, function(i) outer(z, 2 * (0:5), "^") / n^i))
fit <- lm.fit(design[use, ], response[use])
print(matrix(coef(fit), 6), digits = 9)
print(range(fit$residuals))
