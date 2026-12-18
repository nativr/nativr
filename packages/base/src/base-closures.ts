// Independently authored R. Ship the source with the already preloaded core package data.
// The host verifies the declarations and builds fresh closures in each base namespace.
export const baseClosureSource = `identity <- function(x) x
force <- function(x) x
Negate <- function(f) {
  f <- match.fun(f)
  function(...) !f(...)
}
Filter <- function(f, x) {
  f <- match.fun(f)
  keep <- as.logical(unlist(lapply(x, f), use.names=FALSE))
  x[!is.na(keep) & keep]
}
Position <- function(f, x, right=FALSE, nomatch=NA_integer_) {
  f <- match.fun(f)
  indices <- seq_along(x)
  if (right) indices <- rev(indices)
  for (i in indices) if (f(x[[i]])) return(i)
  nomatch
}
Find <- function(f, x, right=FALSE, nomatch=NULL) {
  f <- match.fun(f)
  i <- Position(f, x, right)
  if (is.na(i)) nomatch else x[[i]]
}
loadNamespace <- function(package, lib.loc=NULL, keep.source=FALSE,
                          partial=FALSE, versionCheck=NULL, keep.parse.data=FALSE) {
  key <- as.character(package)[[1L]]
  if (!is.null(versionCheck)) stop("Explicit namespace version checks are unavailable")
  if (!isNamespaceLoaded(key)) {
    if (keep.source || keep.parse.data) stop("Namespace source retention is unavailable")
    if (partial) stop("Partial namespace loading is unavailable")
    if (!is.null(lib.loc) && !requireNamespace(key, lib.loc=lib.loc, quietly=TRUE))
      stop("Package unavailable in the requested library")
  }
  getNamespace(key)
}
\`+.Date\` <- function(e1, e2) {
  if (nargs() == 1L) return(e1)
  if (inherits(e1, "Date") && inherits(e2, "Date"))
    stop("binary + is not defined for \\"Date\\" objects")
  day_value <- function(v) {
    if (inherits(v, "difftime")) {
      units(v) <- "days"
      v <- round(v)
    }
    v <- unclass(v)
    attr(v, "units") <- NULL
    v
  }
  total <- day_value(e1) + day_value(e2)
  class(total) <- "Date"
  total
}
\`-.Date\` <- function(e1, e2) {
  if (nargs() == 1L) stop("unary - is not defined for \\"Date\\" objects")
  if (inherits(e2, "Date")) return(difftime(e1, e2, units = "days"))
  if (inherits(e2, "difftime")) {
    units(e2) <- "days"
    e2 <- unclass(round(e2))
    attr(e2, "units") <- NULL
  } else if (!is.null(attr(e2, "class"))) {
    stop("can only subtract from \\"Date\\" objects")
  }
  total <- unclass(as.Date(e1)) - e2
  class(total) <- "Date"
  total
}
Ops.Date <- function(e1, e2) {
  if (nargs() == 1L) stop(sprintf("unary %s not defined for \\"Date\\" objects", .Generic))
  if (!(.Generic %in% c("==", "!=", "<", ">", "<=", ">=")))
    stop(sprintf("%s not defined for \\"Date\\" objects", .Generic))
  if (is.character(e1)) e1 <- as.Date(e1)
  if (is.character(e2)) e2 <- as.Date(e2)
  get(.Generic, envir = baseenv())(unclass(e1), unclass(e2))
}
Ops.ordered <- function(e1, e2) {
  unary <- nargs() == 1L
  if (unary || !(.Generic %in% c("==", "!=", "<", ">", "<=", ">="))) {
    warning(sprintf("'%s' is not meaningful for ordered factors", .Generic))
    return(rep.int(NA, if (unary) length(e1) else max(length(e1), length(e2))))
  }
  # Level sets are compared with ==, so an NA level makes the check itself fail, as in R.
  if (is.factor(e1) && is.factor(e2) &&
      (length(levels(e1)) != length(levels(e2)) || !all(levels(e1) == levels(e2))))
    stop("level sets of factors are different")
  shared <- if (is.ordered(e1)) levels(e1) else levels(e2)
  # Ordered values compare by level position; other operands are matched against the levels.
  rank <- function(x) if (is.factor(x)) as.integer(x) else match(as.character(x), shared)
  if (.Generic %in% c("==", "!=")) {
    label <- function(x) if (is.factor(x)) as.character(x) else x
    return(get(.Generic, envir = baseenv())(label(e1), label(e2)))
  }
  get(.Generic, envir = baseenv())(rank(e1), rank(e2))
}
Math.Date <- function(x, ...) stop(sprintf("%s not defined for \\"Date\\" objects", .Generic))
Summary.Date <- function(..., na.rm) {
  if (!(.Generic %in% c("max", "min", "range")))
    stop(sprintf("%s not defined for \\"Date\\" objects", .Generic))
  days <- lapply(list(...), function(v) unclass(as.Date(v)))
  total <- do.call(.Generic, c(days, na.rm = na.rm))
  class(total) <- "Date"
  total
}
c.Date <- function(..., recursive = FALSE) {
  days <- unlist(lapply(list(...), function(v) unclass(as.Date(v))))
  class(days) <- "Date"
  days
}
format.Date <- function(x, ...) {
  shown <- format(as.POSIXlt(x), ...)
  names(shown) <- names(x)
  shown
}
print.Date <- function(x, max = NULL, ...) {
  if (length(x) == 0L) cat("Date of length 0\\n")
  else print(format(x), max = max, ...)
  invisible(x)
}
\`-.POSIXt\` <- function(e1, e2) {
  if (nargs() == 1L) stop("unary '-' is not defined for \\"POSIXt\\" objects")
  if (inherits(e2, "POSIXt")) return(difftime(e1, e2))
  if (inherits(e2, "difftime")) {
    units(e2) <- "secs"
    e2 <- unclass(e2)
    attr(e2, "units") <- NULL
  } else if (!is.null(attr(e2, "class"))) {
    stop("can only subtract from \\"POSIXt\\" objects")
  }
  total <- unclass(as.POSIXct(e1)) - e2
  class(total) <- c("POSIXct", "POSIXt")
  total
}
Ops.POSIXt <- function(e1, e2) {
  if (nargs() == 1L) stop(sprintf("unary '%s' not defined for \\"POSIXt\\" objects", .Generic))
  if (!(.Generic %in% c("==", "!=", "<", ">", "<=", ">=")))
    stop(sprintf("'%s' not defined for \\"POSIXt\\" objects", .Generic))
  as_seconds <- function(v) {
    if (is.character(v) || inherits(v, "POSIXlt")) v <- as.POSIXct(v)
    unclass(v)
  }
  get(.Generic, envir = baseenv())(as_seconds(e1), as_seconds(e2))
}
Summary.POSIXct <- function(..., na.rm) {
  if (!(.Generic %in% c("max", "min", "range")))
    stop(sprintf("'%s' not defined for \\"POSIXt\\" objects", .Generic))
  values <- list(...)
  zone <- attr(values[[1L]], "tzone")
  total <- do.call(.Generic, c(lapply(values, function(v) unclass(as.POSIXct(v))), na.rm = na.rm))
  attributes(total) <- NULL
  class(total) <- c("POSIXct", "POSIXt")
  attr(total, "tzone") <- zone
  total
}
print.POSIXct <- function(x, tz = "", usetz = TRUE, max = NULL, ...) {
  if (length(x) == 0L) cat(class(x)[1L], " of length 0\\n", sep = "")
  else print(format(x, tz = tz, usetz = usetz), max = max, ...)
  invisible(x)
}
print.POSIXlt <- function(x, tz = "", usetz = TRUE, max = NULL, ...) {
  if (length(x) == 0L) cat(class(x)[1L], " of length 0\\n", sep = "")
  else print(format(x, tz = tz, usetz = usetz), max = max, ...)
  invisible(x)
}
format.difftime <- function(x, ...) {
  shown <- paste(format(unclass(x), ...), units(x))
  names(shown) <- names(x)
  shown
}
print.difftime <- function(x, digits = getOption("digits"), ...) {
  unit <- units(x)
  plain <- unclass(x)
  attr(plain, "units") <- NULL
  if (length(x) == 0L) cat("difftime of length 0\\n")
  else if (is.array(x) || length(x) > 1L) {
    cat("Time differences in ", unit, "\\n", sep = "")
    print(plain, digits = digits, ...)
  } else {
    cat("Time difference of ", format(plain, digits = digits), " ", unit, "\\n", sep = "")
  }
  invisible(x)
}
as.double.difftime <- function(x, units = "auto", ...) {
  if (units != "auto") units(x) <- units
  plain <- unclass(x)
  attr(plain, "units") <- NULL
  as.vector(plain, "double")
}
Ops.difftime <- function(e1, e2) {
  seconds <- function(v) {
    if (inherits(v, "difftime")) units(v) <- "secs"
    v <- unclass(v)
    attr(v, "units") <- NULL
    v
  }
  if (nargs() == 1L) {
    if (!(.Generic %in% c("+", "-")))
      stop(sprintf("unary '%s' not defined for \\"difftime\\" objects", .Generic))
    if (.Generic == "-") {
      unit <- units(e1)
      e1 <- -unclass(e1)
      attr(e1, "units") <- unit
      class(e1) <- "difftime"
    }
    return(e1)
  }
  if (.Generic %in% c("==", "!=", "<", ">", "<=", ">="))
    return(get(.Generic, envir = baseenv())(seconds(e1), seconds(e2)))
  if (!(.Generic %in% c("+", "-")))
    stop(sprintf("'%s' not defined for \\"difftime\\" objects", .Generic))
  both <- inherits(e1, "difftime") && inherits(e2, "difftime")
  unit <- if (both && units(e1) != units(e2)) "secs"
    else if (inherits(e1, "difftime")) units(e1) else units(e2)
  as_unit <- function(v) {
    if (inherits(v, "difftime")) units(v) <- unit
    v <- unclass(v)
    attr(v, "units") <- NULL
    v
  }
  total <- get(.Generic, envir = baseenv())(as_unit(e1), as_unit(e2))
  attr(total, "units") <- unit
  class(total) <- "difftime"
  total
}
\`*.difftime\` <- function(e1, e2) {
  if (inherits(e1, "difftime") && inherits(e2, "difftime"))
    stop("both arguments of * cannot be \\"difftime\\" objects")
  if (inherits(e2, "difftime")) {
    swap <- e1
    e1 <- e2
    e2 <- swap
  }
  unit <- units(e1)
  total <- unclass(e1) * e2
  attr(total, "units") <- unit
  class(total) <- "difftime"
  total
}
\`/.difftime\` <- function(e1, e2) {
  if (inherits(e2, "difftime")) stop("second argument of / cannot be a \\"difftime\\" object")
  unit <- units(e1)
  total <- unclass(e1) / e2
  attr(total, "units") <- unit
  class(total) <- "difftime"
  total
}
Math.difftime <- function(x, ...) {
  if (!(.Generic %in% c("abs", "sign", "floor", "ceiling", "trunc", "round", "signif")))
    stop(sprintf("'%s' not defined for \\"difftime\\" objects", .Generic))
  unit <- units(x)
  plain <- unclass(x)
  attr(plain, "units") <- NULL
  total <- get(.Generic, envir = baseenv())(plain, ...)
  attr(total, "units") <- unit
  class(total) <- "difftime"
  total
}
Summary.difftime <- function(..., na.rm) {
  if (!(.Generic %in% c("max", "min", "range", "sum")))
    stop(sprintf("'%s' not defined for \\"difftime\\" objects", .Generic))
  values <- list(...)
  given <- unique(vapply(values, function(v) if (inherits(v, "difftime")) units(v) else "", ""))
  given <- given[nzchar(given)]
  unit <- if (length(given) == 1L) given else "secs"
  plain <- lapply(values, function(v) {
    if (inherits(v, "difftime")) units(v) <- unit
    v <- unclass(v)
    attr(v, "units") <- NULL
    v
  })
  total <- do.call(.Generic, c(plain, na.rm = na.rm))
  attr(total, "units") <- unit
  class(total) <- "difftime"
  total
}
c.difftime <- function(..., recursive = FALSE) {
  values <- list(...)
  given <- unique(vapply(values, function(v) if (inherits(v, "difftime")) units(v) else "", ""))
  given <- given[nzchar(given)]
  unit <- if (length(given) == 1L) given else "secs"
  total <- unlist(lapply(values, function(v) {
    if (inherits(v, "difftime")) units(v) <- unit
    v <- unclass(v)
    attr(v, "units") <- NULL
    v
  }))
  attr(total, "units") <- unit
  class(total) <- "difftime"
  total
}
format.factor <- function(x, ...) {
  labels <- levels(x)[x]
  kept <- attributes(x)[intersect(names(attributes(x)), c("names", "dim", "dimnames"))]
  attributes(labels) <- if (length(kept)) kept
  format(labels, ...)
}
print.noquote <- function(x, quote = FALSE, right = FALSE, ...) {
  shown <- x
  kept <- setdiff(oldClass(shown), "noquote")
  class(shown) <- if (length(kept)) kept
  print(shown, quote = quote, right = right, ...)
  invisible(x)
}
format.pval <- function(pv, digits = max(1L, getOption("digits") - 2L),
                        eps = .Machine$double.eps, na.form = "NA", ...) {
  shown <- character(length(pv))
  absent <- is.na(pv)
  small <- !absent & pv < eps
  rest <- !absent & !small
  if (any(rest)) {
    joint <- format(pv[rest], digits = digits, ...)
    if (any(grepl("e", joint, fixed = TRUE))) {
      # Values from 1e-3 up share fixed notation; smaller ones are formatted one at a time.
      values <- pv[rest]
      fixed <- values >= 1e-3
      joint[fixed] <- format(values[fixed], digits = digits, ...)
      joint[!fixed] <- vapply(values[!fixed], function(p) format(p, digits = digits, ...), "")
    }
    shown[rest] <- joint
  }
  if (any(small)) {
    places <- max(1L, digits - 2L)
    if (any(rest)) {
      width <- max(nchar(shown[rest]))
      if (places > 1L && places + 6L > width) places <- max(1L, width - 7L)
      gap <- if (places == 1L && width <= 6L) "" else " "
    } else gap <- if (places == 1L) "" else " "
    shown[small] <- paste0("<", gap, format(eps, digits = places))
  }
  shown[absent] <- na.form
  shown
}
print.htest <- function(x, digits = getOption("digits"), prefix = "\\t", ...) {
  cat("\\n")
  cat(strwrap(x$method, prefix = prefix), sep = "\\n")
  cat("\\n")
  cat("data:  ", x$data.name, "\\n", sep = "")
  parts <- character()
  if (!is.null(x$statistic))
    parts <- c(parts, paste(names(x$statistic), "=",
                            format(x$statistic, digits = max(1L, digits - 2L))))
  if (!is.null(x$parameter))
    parts <- c(parts, paste(names(x$parameter), "=",
                            format(x$parameter, digits = max(1L, digits - 2L))))
  if (!is.null(x$p.value)) {
    shown <- format.pval(x$p.value, digits = max(1L, digits - 3L))
    parts <- c(parts, paste("p-value", if (startsWith(shown, "<")) shown else paste("=", shown)))
  }
  cat(strwrap(paste(parts, collapse = ", ")), sep = "\\n")
  if (!is.null(x$alternative)) {
    cat("alternative hypothesis: ")
    if (!is.null(x$null.value)) {
      if (length(x$null.value) == 1L) {
        relation <- switch(x$alternative, two.sided = "not equal to",
                           less = "less than", greater = "greater than")
        cat("true ", names(x$null.value), " is ", relation, " ", x$null.value, "\\n", sep = "")
      } else {
        cat(x$alternative, "\\nnull values:\\n", sep = "")
        print(x$null.value, digits = digits, ...)
      }
    } else cat(x$alternative, "\\n", sep = "")
  }
  if (!is.null(x$conf.int))
    cat(format(100 * attr(x$conf.int, "conf.level")), " percent confidence interval:\\n", " ",
        paste(format(x$conf.int[1:2], digits = digits), collapse = " "), "\\n", sep = "")
  if (!is.null(x$estimate)) {
    cat("sample estimates:\\n")
    print(x$estimate, digits = digits, ...)
  }
  cat("\\n")
  invisible(x)
}
print.lm <- function(x, digits = max(3L, getOption("digits") - 3L), ...) {
  cat("\\nCall:\\n", paste(deparse(x$call), collapse = "\\n"), "\\n\\n", sep = "")
  estimates <- x$coefficients
  if (length(estimates)) {
    cat("Coefficients:\\n")
    print.default(format(estimates, digits = digits), print.gap = 2L, quote = FALSE)
  } else cat("No coefficients\\n")
  cat("\\n")
  invisible(x)
}
print.summary.lm <- function(x, digits = max(3L, getOption("digits") - 3L),
                             signif.stars = getOption("show.signif.stars"), ...) {
  if (is.null(signif.stars)) signif.stars <- TRUE
  cat("\\nCall:\\n", paste(deparse(x$call), collapse = "\\n"), "\\n\\n", sep = "")
  residuals <- x$residuals
  residual.df <- x$df[2L]
  cat(if (!is.null(x$weights) && length(unique(x$weights)) > 1L) "Weighted ", "Residuals:\\n", sep = "")
  if (residual.df > 5L) {
    spread <- quantile(residuals)
    spread <- structure(zapsmall(spread, digits + 1L), names = c("Min", "1Q", "Median", "3Q", "Max"))
    print(spread, digits = digits, ...)
  } else if (residual.df > 0L) {
    print(residuals, digits = digits, ...)
  } else {
    cat("ALL", x$df[1L], "residuals are 0: no residual degrees of freedom!")
    cat("\\n")
  }
  if (length(x$aliased) == 0L) {
    cat("\\nNo Coefficients\\n")
  } else {
    undefined <- sum(x$aliased)
    if (undefined > 0L)
      cat("\\nCoefficients: (", undefined, " not defined because of singularities)\\n", sep = "")
    else cat("\\nCoefficients:\\n")
    estimates <- x$coefficients
    if (undefined > 0L) {
      full <- matrix(NA_real_, length(x$aliased), 4L,
                     dimnames = list(names(x$aliased), colnames(estimates)))
      full[!x$aliased, ] <- estimates
      estimates <- full
    }
    printCoefmat(estimates, digits = digits, signif.stars = signif.stars, na.print = "NA", ...)
  }
  cat("\\nResidual standard error:", format(signif(x$sigma, digits)), "on", residual.df,
      "degrees of freedom")
  cat("\\n")
  if (!is.null(x$na.action) && length(x$na.action))
    cat("  (", length(x$na.action), " observation", if (length(x$na.action) > 1L) "s",
        " deleted due to missingness)\\n", sep = "")
  if (!is.null(x$fstatistic)) {
    f <- x$fstatistic
    cat("Multiple R-squared: ", formatC(x$r.squared, digits = digits))
    cat(",\\tAdjusted R-squared: ", formatC(x$adj.r.squared, digits = digits),
        "\\nF-statistic:", formatC(f[1L], digits = digits), "on", f[2L], "and", f[3L],
        "DF,  p-value:",
        format.pval(pf(f[1L], f[2L], f[3L], lower.tail = FALSE), digits = digits))
    cat("\\n")
  }
  cat("\\n")
  invisible(x)
}
print.logLik <- function(x, digits = getOption("digits"), ...) {
  cat("'log Lik.' ", paste(format(c(x), digits = digits), collapse = ", "),
      " (df=", format(attr(x, "df")), ")\\n", sep = "")
  invisible(x)
}
`;
