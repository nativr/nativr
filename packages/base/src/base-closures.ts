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
`;
