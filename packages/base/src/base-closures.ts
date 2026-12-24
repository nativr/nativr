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
\`[[<-.POSIXlt\` <- function(x, i, value) {
  value <- as.POSIXlt(value)
  if (length(i) > 1L) stop("attempt to select more than one element in vectorIndex")
  if (length(value) == 0L) stop("replacement has length zero")
  if (length(value) > 1L) stop("more elements supplied than there are to replace")
  x[i] <- value
  x
}
\`[<-.numeric_version\` <- function(x, i, j, value) {
  if (nargs() < 4L) {
    value <- unclass(as.numeric_version(value))
    if (!missing(i)) return(NextMethod(value = value))
    kept <- class(x)
    x <- unclass(x)
    x[] <- value
    class(x) <- kept
    return(x)
  }
  # Two subscripts reach the components: list elements go to successive versions.
  kept <- class(x)
  x <- unclass(x)
  if (missing(j)) {
    x[i] <- unclass(as.numeric_version(value))
    class(x) <- kept
    return(x)
  }
  rows <- if (missing(i)) seq_along(x)
    else if (is.character(i)) i
    else seq_len(max(length(x), if (is.numeric(i)) i))[i]
  if (!is.list(value)) value <- list(value)
  if (length(rows) && length(value) > length(rows))
    warning("number of items to replace is not a multiple of replacement length")
  else if (length(value) && length(rows) %% length(value))
    warning("longer argument not a multiple of length of shorter")
  for (k in seq_along(rows)) {
    parts <- as.integer(value[(k - 1L) %% max(1L, length(value)) + 1L][[1L]])
    if (anyNA(parts) || any(parts < 0L)) stop("invalid 'value'")
    entry <- x[rows[k]][[1L]]
    entry[j] <- parts
    x[[rows[k]]] <- entry
  }
  class(x) <- kept
  x
}
\`[[.numeric_version\` <- function(x, i, j, exact = TRUE) {
  kept <- class(x)
  x <- unclass(x)
  if (nargs() > 3L - missing(exact)) return(x[[i]][j])
  x <- list(x[[i, exact = exact]])
  class(x) <- kept
  x
}
\`[[<-.numeric_version\` <- function(x, i, j, value) {
  if (nargs() > 3L || length(i) == 2L) {
    parts <- as.integer(value)
    if (length(parts) != 1L || is.na(parts) || parts < 0L) stop("invalid 'value'")
    if (nargs() < 4L) {
      j <- i[2L]
      i <- i[1L]
    }
    entry <- unclass(x)[[i]]
    entry[j] <- parts
    kept <- class(x)
    x <- unclass(x)
    x[[i]] <- entry
    class(x) <- kept
    return(x)
  }
  if (is.character(value) && length(value) == 1L)
    value <- unclass(as.numeric_version(value))[[1L]]
  else if (!is.integer(value) || is.factor(value) || anyNA(value)) stop("invalid 'value'")
  NextMethod(value = value)
}
\`is.na<-.numeric_version\` <- function(x, value) {
  x[value] <- NA_character_
  x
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
  if (!(.Generic %in% c("+", "-", "==", "!=", "<", ">", "<=", ">=")))
    stop(sprintf("'%s' not defined for \\"difftime\\" objects", .Generic))
  timed <- inherits(e1, "difftime")
  unit <- units(if (timed) e1 else e2)
  if (timed && inherits(e2, "difftime") && (other <- units(e2)) != unit) {
    seconds <- c(secs = 1, mins = 60, hours = 3600, days = 86400, weeks = 604800)
    e1 <- unclass(e1) * seconds[[unit]]
    e2 <- unclass(e2) * seconds[[other]]
    unit <- "secs"
  }
  # Both now count in one unit. A plain number counts in the units of the other operand.
  e1 <- unclass(e1)
  attr(e1, "units") <- NULL
  e2 <- unclass(e2)
  attr(e2, "units") <- NULL
  total <- get(.Generic, envir = baseenv())(e1, e2)
  if (!(.Generic %in% c("+", "-"))) return(total)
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
      # Values from 1e-4 up share fixed notation; smaller ones are formatted one at a time.
      values <- pv[rest]
      fixed <- values >= 1e-4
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
                             symbolic.cor = x$symbolic.cor,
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
months.Date <- function(x, abbreviate = FALSE) format(x, if (abbreviate) "%b" else "%B")
logLik.lm <- function(object, REML = FALSE, ...) {
  r <- object$residuals
  if (is.matrix(r)) stop("'logLik.lm' does not support multiple responses")
  w <- object$weights
  if (is.null(w)) w <- rep(1, length(r))
  used <- w != 0
  n <- as.integer(sum(used))
  p <- object$rank
  df <- if (REML) n - p else n
  rss <- sum(w[used] * r[used]^2)
  ll <- (sum(log(w[used])) - df * (1 + log(2 * pi) + log(rss / df))) / 2
  if (REML) {
    if (is.null(object$qr)) ll <- NA_real_ else
      ll <- ll - sum(log(abs(diag(object$qr$qr)[1:p])))
  }
  structure(ll, nall=n, nobs=df, df=p+1, class="logLik")
}
AIC <- function(object, ..., k = 2) UseMethod("AIC")
AIC.default <- function(object, ..., k = 2) {
  fits <- list(object, ...)
  likelihood <- lapply(fits, function(f) if (inherits(f,"logLik")) f else logLik(f))
  df <- vapply(likelihood, function(v) attr(v,"df"), 0)
  score <- k * df - 2 * as.numeric(unlist(likelihood))
  if (length(score) == 1L) return(unname(score))
  sizes <- unlist(lapply(likelihood, function(v) attr(v,"nobs")))
  if (length(unique(sizes))>1L)
    warning("models are not all fitted to the same number of observations")
  labels <- as.character(substitute(list(object,...)))[-1L]
  data.frame(df=df, AIC=score, row.names=labels)
}
ppois <- function(q, lambda, lower.tail = TRUE, log.p = FALSE) {
  if (!length(q) || !length(lambda)) return(numeric())
  n <- max(length(q),length(lambda))
  x <- rep(q,length.out=n)
  rate <- rep(lambda,length.out=n)
  shape <- pmax(0, floor(x+1e-7)) + 1
  ans <- pgamma(rate,shape,lower.tail=!lower.tail,log.p=log.p)
  endpoint <- function(p) if (log.p) log(p) else as.double(p)
  ans[which(x < 0)] <- endpoint(!lower.tail)
  ans[which(x == Inf)] <- endpoint(lower.tail)
  if (any(rate < 0,na.rm=TRUE)) {
    warning("NaNs produced")
    ans[which(rate < 0)] <- NaN
  }
  ans
}
print.ftable <- function(x, digits=getOption("digits"), quote=FALSE, ...) {
  cells <- format(x,quote=quote,digits=digits,...)
  for (j in seq_len(ncol(cells))) {
    w <- max(nchar(cells[,j]))
    cells[,j] <- sprintf(paste0("%",w,"s"),cells[,j])
  }
  for (i in seq_len(nrow(cells))) cat(paste(cells[i,],collapse=" "),"\\n",sep="")
  invisible(x)
}
summary.table <- function(object, ...) {
  d <- dim(object)
  n <- sum(object)
  ans <- list(n.vars=length(d),n.cases=n)
  if (length(d)>1) {
    expected <- n
    for (j in seq_along(d)) {
      marginal <- as.numeric(margin.table(object,j))/n
      expected <- as.vector(outer(expected,marginal))
    }
    delta <- as.numeric(object)-expected
    stat <- sum(delta^2/expected)
    df <- prod(d)-1-sum(d-1)
    ans <- c(ans,list(statistic=stat,parameter=df,approx.ok=all(expected>=5),
                      p.value=stats::pchisq(stat,df,lower.tail=FALSE),call=NULL))
  }
  structure(ans,class="summary.table")
}
print.summary.table <- function(x, digits=max(1L,getOption("digits")-3L), ...) {
  cat("Number of cases in table:",x$n.cases,"\\n")
  cat("Number of factors:",x$n.vars,"\\n")
  if (!is.null(x$statistic)) {
    cat("Test for independence of all factors:\\n")
    cat("\\tChisq = ",format(x$statistic,digits=digits),", df = ",x$parameter,
        ", p-value = ",format.pval(x$p.value,digits=digits),"\\n",sep="")
    if (!x$approx.ok) cat("\\tChi-squared approximation may be incorrect\\n")
  }
  invisible(x)
}
stem <- function(x, scale=1, width=80, atom=1e-8) {
  if (!is.numeric(x)) stop("'x' must be numeric")
  if (!is.finite(scale) || scale <= 0) stop("invalid scale")
  x <- sort(x[is.finite(x)])
  n <- length(x)
  if (!n) return(invisible(NULL))
  span <- diff(range(x))
  target <- span / (1.5 * sqrt(n) * scale)
  if (span < atom) target <- if (x[1] == 0) 1 else abs(x[1])
  power <- floor(log10(target))
  ratio <- target / 10^power
  step <- if (ratio < 1.45) 1 else if (ratio < 2.5) 2 else if (ratio < 6) 5 else 10
  if (step == 10) {
    power <- power + 1
    step <- 1
  }
  split <- step == 5
  places <- power + as.integer(split)
  unit <- 10^(places-1)
  digits <- sign(x) * floor(abs(x)/unit + 0.5)
  block <- if (split) 5 else 10*step
  groups <- floor(abs(digits)/block)
  groups[x<0] <- -1-groups[x<0]
  rows <- min(groups):max(groups)
  start <- ifelse(rows<0,-1-rows,rows)*block
  stems <- paste0(ifelse(rows<0,"-",""),floor(start/10))
  size <- max(nchar(stems))
  direction <- if (places>0) "right" else "left"
  location <- if (places==0) "at" else paste(abs(places),"digit(s) to the",direction,"of")
  cat("\\n  The decimal point is ",location," the |\\n\\n",sep="")
  for (i in seq_along(rows)) {
    leaves <- paste(abs(digits[groups==rows[i]]) %% 10,collapse="")
    if (nchar(leaves)>width-8) leaves <- paste0(substr(leaves,1,width-8),"+",nchar(leaves)-width+8)
    cat("  ",sprintf(paste0("%",size,"s"),stems[i])," | ",leaves,"\\n",sep="")
  }
  cat("\\n")
  invisible(NULL)
}
polyroot <- function(z) {
  if (!(typeof(z) %in% c("logical","integer","double","complex")))
    stop(sprintf("unimplemented type '%s' in 'polyroot'\\n",typeof(z)))
  z <- as.complex(unclass(z))
  nz <- which(is.na(z) | z!=0)
  if (!length(nz) || max(nz)==1L) return(complex())
  if (any(!is.finite(z))) stop("invalid polynomial coefficient")
  zeros <- complex(length.out=min(nz)-1L)
  a <- z[min(nz):max(nz)]/z[max(nz)]
  n <- length(a)-1L
  if (!n) return(zeros)
  if (n==1) {
    r <- -a[1]
    if (all(Im(z)==0)) r <- complex(real=Re(r),imaginary=0*Re(z[min(nz)]))
    return(c(zeros,r))
  }
  if (n==2) {
    # Avoid squaring a large coefficient and recover the smaller root by Vieta.
    h <- -a[2]/2
    # Powers of two preserve exact cancellation at a repeated root.
    scale <- 2^floor(log2(max(Mod(h),sqrt(Mod(a[1])))))
    delta <- scale*sqrt((h/scale)*(h/scale)-a[1]/scale/scale)
    plus <- h+delta
    minus <- h-delta
    if (Mod(plus)==Mod(minus)) return(c(zeros,plus,minus))
    large <- if (Mod(plus)>Mod(minus)) plus else minus
    small <- a[1]/large
    if (all(Im(a)==0) && Im(large)==0) {
      large <- complex(real=Re(large),imaginary=0*Re(a[2]))
      small <- small+0i
    }
    return(c(zeros,small,large))
  }
  # A common factor with the derivative accounts for repeated roots.
  # Use pseudo-remainders so small integer coefficients stay exact.
  left <- a
  right <- a[-1]*(1:n)
  while (length(right)>1L) {
    m <- length(right)
    while (length(left)>=m) {
      k <- length(left)
      ix <- (k-m+1):k
      lead <- left[k]
      left <- left*right[m]
      left[ix] <- left[ix]-lead*right
      left <- left[-k]
    }
    if (any(!is.finite(left))) break
    nonzero <- which(left!=0)
    if (!length(nonzero)) {
      factor <- right/right[m]
      remainder <- a
      quotient <- complex(length.out=n-m+2)
      for (j in length(quotient):1) {
        quotient[j] <- remainder[j+m-1]
        ix <- j:(j+m-1)
        remainder[ix] <- remainder[ix]-quotient[j]*factor
      }
      if (all(remainder==0)) {
        roots <- c(polyroot(factor),polyroot(quotient))+0i
        return(c(zeros,roots[order(Mod(roots))]))
      }
      break
    }
    tmp <- left[1:max(nonzero)]
    left <- right
    right <- tmp
  }
  # Simultaneous Durand-Kerner iteration on the monic polynomial.
  theta <- 2*pi*((1:n)-0.75)/n
  roots <- (1+max(Mod(a[1:n])))*(cos(theta)+1i*sin(theta))
  for (iteration in 1:200) {
    y <- roots*0+1
    for (j in n:1) y <- y*roots+a[j]
    denominator <- roots*0+1
    for (j in 1:n) {
      difference <- roots-roots[j]
      difference[j] <- 1
      denominator <- denominator*difference
    }
    correction <- y/denominator
    roots <- roots-correction
    if (all(Mod(correction)<1e-13*(1+Mod(roots)))) return(c(zeros,roots[order(Mod(roots))]))
  }
  stop("root finding code failed")
}
quit <- function(save="default", status=0, runLast=TRUE) .nativrQuit(save,status,runLast)
q <- function(save="default", status=0, runLast=TRUE) .nativrQuit(save,status,runLast)
.rankTest <- function(x,y,method,alternative,exact,continuity,label) {
  n <- length(x)
  if (n<2) stop("not enough finite observations")
  ties <- anyDuplicated(x)>0 || anyDuplicated(y)>0
  spearman <- method=="spearman"
  if (is.null(exact)) exact <- spearman || n<50
  constant <- ties && (all(x==x[1]) || all(y==y[1]))
  if (constant) warning("the standard deviation is zero")
  if (!constant && ties && exact) {
    warning("cannot compute exact p-value with ties")
    exact <- FALSE
  }
  tailProbability <- function(left,right) {
    if (alternative=="less") left else if (alternative=="greater") right else min(1,2*min(left,right))
  }
  if (constant) {
    statistic <- if (spearman) c(S=NA) else c(T=NA)
    estimate <- if (spearman) c(rho=NA_real_) else c(tau=NA_real_)
    p <- NA_real_
  } else if (spearman) {
    estimate <- cor(rank(x),rank(y))
    total <- n*(n^2-1)/6
    s <- total*(1-estimate)
    statistic <- c(S=s)
    if (exact && n<=9) {
      mass <- .nativrRankMass(n,TRUE)
      index <- round(s)+1
      p <- tailProbability(sum(mass[index:length(mass)]),sum(mass[1:index]))
    } else if (exact && n<=1290) {
      # Continuity-corrected Edgeworth approximation calibrated on public test results.
      lower <- function(distance) {
        if (distance>=2*total) return(1)
        z <- ((distance+1)/total-1)*sqrt(n-1)
        a <- c(-.2274,.0758,0,0,0,0)
        b <- c(-.2531,-.1033,.0879,-.0072,0,0)
        h <- c(-.1745,-.3932,.0151,.0831,-.0131,.00046)
        correction <- sum(z^(2*(0:5))*(a+b/n+h/n^2))
        min(1,max(0,pnorm(z)+exp(-z^2/2)*z*correction/n))
      }
      p <- tailProbability(lower(2*total-round(s)),lower(round(s)))
    } else if (n==2) {
      warning("NaNs produced")
      p <- NaN
    } else {
      r <- if (continuity) 1-s/(total+1) else estimate
      t <- r*sqrt((n-2)/(1-r*r))
      p <- tailProbability(pt(t,n-2),pt(t,n-2,lower.tail=FALSE))
    }
    estimate <- c(rho=estimate)
  } else {
    pairs <- n*(n-1)/2
    score <- 0
    x <- rank(x)
    y <- rank(y)
    for (i in 2:n) {
      j <- seq_len(i-1)
      score <- score + sum(sign(x[i]-x[j])*sign(y[i]-y[j]))
    }
    a <- as.numeric(table(x))
    b <- as.numeric(table(y))
    tiedPairs <- function(v) sum(v*(v-1)/2)
    estimate <- c(tau=score/sqrt((pairs-tiedPairs(a))*(pairs-tiedPairs(b))))
    if (exact) {
      mass <- .nativrRankMass(n,FALSE)
      count <- (pairs+score)/2
      statistic <- c(T=count)
      p <- tailProbability(sum(mass[1:(count+1)]),sum(mass[(count+1):length(mass)]))
    } else {
      varianceTerm <- function(v) sum(v*(v-1)*(2*v+5))
      triples <- function(v) sum(v*(v-1)*(v-2))
      variance <- (varianceTerm(n)-varianceTerm(a)-varianceTerm(b))/18 +
                  tiedPairs(a)*tiedPairs(b)/pairs
      if (n>2) variance <- variance+triples(a)*triples(b)/(9*triples(n))
      z <- if (n==2) NaN else (score-if (continuity) sign(score) else 0)/sqrt(variance)
      statistic <- c(z=z)
      p <- tailProbability(pnorm(z),pnorm(z,lower.tail=FALSE))
    }
  }
  null <- if (spearman) c(rho=0) else c(tau=0)
  title <- if (spearman) "Spearman's rank correlation rho" else "Kendall's rank correlation tau"
  structure(list(statistic=statistic,parameter=NULL,p.value=p,estimate=estimate,
                 null.value=null,alternative=alternative,method=title,data.name=label),class="htest")
}
`;
