import { afterAll, beforeAll, expect, it } from "vitest";
import { createR } from "../src/index.js";
import type { NativRSession } from "../src/index.js";

const parserAssets = new URL("../../parser/assets/", import.meta.url);

let runtime: NativRSession;

beforeAll(async () => {
  runtime = await createR({
    execution: "inline",
    assets: {
      treeSitterRuntimeWasm: new URL("web-tree-sitter.wasm", parserAssets),
      rGrammarWasm: new URL("tree-sitter-r.wasm", parserAssets),
    },
  });
});

afterAll(async () => {
  await runtime.dispose();
});

// Copying stored elements is one operation. Each of these exceeded the default step budget when
// every copied element was also counted as a step.
it.each([
  [
    "appending whole rows",
    'd <- data.frame(a = numeric(), b = character()); for (i in 1:600) d[nrow(d) + 1, ] <- list(i, "x"); dim(d)',
    [600, 2],
  ],
  [
    "appending rows through one cell",
    'd <- data.frame(a = 1); for (i in 2:700) d[i, "a"] <- i; c(nrow(d), sum(d$a))',
    [700, 245350],
  ],
  [
    "appending rows to a long data frame",
    "d <- data.frame(a = 1:5000, b = 1); for (i in 1:50) d[nrow(d) + 1, ] <- list(i, 2); dim(d)",
    [5050, 2],
  ],
  ["transposing a data frame", "dim(t(data.frame(a = 1:30000, b = 2.5)))", [2, 30000]],
  [
    "replacing the rows that meet a condition",
    'd <- data.frame(a = 1:900, b = 1); for (i in 1:100) d[d$a == i, "b"] <- 2; sum(d$b)',
    1000,
  ],
  [
    "replacing the cells that meet a condition",
    "d <- data.frame(a = 1:4500, b = 1); for (i in 1:10) d[is.na(d)] <- 0; sum(d$b)",
    4500,
  ],
  [
    "assigning NA to date-times",
    'p <- as.POSIXct("2024-01-01", tz = "UTC") + 1:2000; for (i in 1:2000) p[i] <- NA; sum(is.na(p))',
    2000,
  ],
  [
    "assigning NA to dates",
    'p <- as.Date("2024-01-01") + 1:10; for (i in 1:6000) p[5] <- NA; sum(is.na(p))',
    1,
  ],
  [
    "assigning NA to a date column",
    'd <- data.frame(d = as.Date("2024-01-01") + 1:10); for (i in 1:5000) d$d[5] <- NA; sum(is.na(d$d))',
    1,
  ],
  [
    "adding columns by name",
    'd <- data.frame(id = 1:20); for (i in 1:1500) d[[paste0("v", i)]] <- i; for (i in 1:300) d[paste0("w", i)] <- i; dim(d)',
    [20, 1801],
  ],
  [
    "adding columns by number and through a cell",
    'd <- data.frame(id = 1:20); for (i in 1:800) d[, i + 1] <- i; for (i in 1:800) d[2, paste0("c", i)] <- i; dim(d)',
    [20, 1601],
  ],
  [
    "replacing a row across many columns",
    "d <- as.data.frame(matrix(0, 50, 20)); l <- as.list(1:20); for (i in 1:2700) d[(i - 1L) %% 50L + 1L, ] <- l; sum(d)",
    10500,
  ],
  [
    "replacing rows across a hundred columns",
    "d <- as.data.frame(matrix(0, 50, 100)); for (i in 1:500) d[1:3, ] <- i; sum(d)",
    150000,
  ],
  [
    "appending 3000 rows by number",
    'd <- data.frame(a = 1); for (i in 2:3000) d[i, "a"] <- i; c(nrow(d), sum(d$a))',
    [3000, 4501500],
  ],
  ["taking heads", "x <- 1:100; for (i in 1:4300) h <- head(x, 3); h", [1, 2, 3]],
  ["taking tails", "x <- 1:100; for (i in 1:4300) h <- tail(x, 3); h", [98, 99, 100]],
  [
    "taking heads of dates",
    'x <- as.Date("2024-01-01") + 0:9; for (i in 1:4300) h <- head(x, 3); length(h)',
    3,
  ],
  ["taking heads in lapply", "x <- rep(list(1:9), 5600); y <- lapply(x, head, 2); length(y)", 5600],
  [
    "transposing in a loop",
    "d <- data.frame(a = 1:20, b = 2.5); for (i in 1:1900) x <- t(d); dim(x)",
    [2, 20],
  ],
  [
    "binding frames with a date column",
    'x <- as.Date("2020-01-01"); r <- do.call(rbind, rep(list(data.frame(a = 1, d = x)), 3500)); dim(r)',
    [3500, 2],
  ],
  [
    "binding frames with five date columns",
    'x <- as.Date("2020-01-01"); r <- do.call(rbind, rep(list(data.frame(a = x, b = x, c = x, d = x, e = x)), 1900)); dim(r)',
    [1900, 5],
  ],
  [
    "splitting dates into many groups",
    's <- split(as.Date("2020-01-01") + 1:20000, 1:20000); length(s)',
    20000,
  ],
  [
    "splitting repeated dates",
    's <- split(as.Date("2020-01-01") + rep(1:4000, 4), rep(1:4000, 4)); length(s)',
    4000,
  ],
  [
    "reading date-times",
    's <- as.POSIXct(rep("2020-01-01 10:00:00", 31000), tz = "UTC"); length(s)',
    31000,
  ],
  [
    "transposing small mixed data frames",
    'd <- data.frame(id = c("x", "y"), n = 1:2); for (i in 1:6500) m <- t(d); c(m)',
    ["x", "1", "y", "2"],
  ],
  [
    "converting small mixed data frames",
    'd <- data.frame(id = c("x", "y", "z"), n = 1:3, b = "q", c = 4:6, e = c(1.5, 2, 3), f = 7:9); for (i in 1:2900) m <- as.matrix(d); m[1, ]',
    ["x", "1", "q", "4", "1.5", "7"],
  ],
  [
    "converting a wide mixed data frame",
    'd <- as.data.frame(matrix(1:12000, 2)); d$k <- "a"; dim(as.matrix(d))',
    [2, 6001],
  ],
  [
    "converting a long mixed data frame",
    's <- as.matrix(data.frame(a = 1:31000 + 0.5, b = "x")); s[31000, 1]',
    "31000.5",
  ],
  [
    "applying over the rows of a mixed data frame",
    'd <- data.frame(id = c("x", "y"), n = 1:2); f <- function(r) r[[2]]; for (i in 1:1300) m <- apply(d, 1, f); m',
    ["1", "2"],
  ],
  [
    "transposing small numeric data frames",
    "d <- data.frame(a = 1:3, b = 4:6); for (i in 1:6200) m <- t(d); c(m)",
    [1, 4, 2, 5, 3, 6],
  ],
  [
    "finding the missing cells of small data frames",
    "d <- data.frame(a = 1:3, b = 2); for (i in 1:6200) m <- is.na(d); sum(m)",
    0,
  ],
  [
    "predicting for new data",
    "m <- lm(dist ~ speed, cars); for (i in 1:3600) p <- predict(m, data.frame(speed = 5)); length(p)",
    1,
  ],
  [
    "taking fitted predictions",
    "m <- lm(dist ~ speed, cars); for (i in 1:9900) p <- predict(m); length(p)",
    50,
  ],
  [
    "taking coefficients",
    "m <- lm(dist ~ speed, cars); for (i in 1:9900) k <- coef(m); length(k)",
    2,
  ],
  [
    "taking residuals",
    "m <- lm(dist ~ speed, cars); for (i in 1:9900) k <- residuals(m); length(k)",
    50,
  ],
  [
    "reading one date-time at a time",
    'for (i in 1:2500) p <- as.POSIXct("2024-01-01 10:00:00", tz = "UTC"); format(p)',
    "2024-01-01 10:00:00",
  ],
  [
    "reading one day at a time as a date-time",
    'for (i in 1:5000) p <- as.POSIXlt("2024-01-01", tz = "UTC"); p$year',
    124,
  ],
  [
    "building small model frames",
    "d <- data.frame(y = c(1, 2, 4, 3), x = 1:4); for (i in 1:3700) m <- model.frame(y ~ x, d); dim(m)",
    [4, 2],
  ],
  [
    "making factors of dates",
    'x <- as.Date("2024-01-01") + 0:9; for (i in 1:1650) f <- factor(x); nlevels(f)',
    10,
  ],
  [
    "reading one cell at a time",
    'd <- data.frame(a = c(3, 1, 2), b = "x"); for (i in 1:10800) r <- d[2, "a"]; r',
    1,
  ],
  [
    "summing cells",
    'd <- data.frame(a = 1:50, b = 2); s <- 0; for (i in 1:5100) s <- s + d[(i %% 50) + 1, "a"]; s',
    130050,
  ],
  [
    "replacing one factor cell",
    'd <- data.frame(f = factor(c("a", "b"))); for (i in 1:12400) d[1, "f"] <- "b"; as.integer(d$f)',
    [2, 2],
  ],
  [
    "replacing one factor element",
    'f <- factor(c("a", "b")); for (i in 1:14100) f[1] <- "b"; as.integer(f)',
    [2, 2],
  ],
  [
    "replacing one factor element by position",
    'f <- factor(c("a", "b")); for (i in 1:14100) f[[1]] <- "b"; as.integer(f)',
    [2, 2],
  ],
  [
    "replacing the factor cell that meets a condition",
    'd <- data.frame(v = 1:10, f = factor("a", levels = c("a", "b"))); for (i in 1:4500) d[d$v == 3, "f"] <- "b"; as.integer(d$f)[2:4]',
    [1, 2, 1],
  ],
  [
    "replacing several factor elements",
    'f <- factor(rep(c("a", "b"), 10)); v <- rep("b", 20); k <- 1:20; for (i in 1:3800) f[k] <- v; sum(as.integer(f))',
    40,
  ],
  [
    "reading one factor cell",
    'd <- data.frame(f = factor(c("a", "b"))); for (i in 1:11000) r <- d[1, "f"]; as.integer(r)',
    1,
  ],
  [
    "binding small frames with a factor column",
    'd <- data.frame(a = 1:2, f = factor(c("a", "b"))); for (i in 1:3000) r <- rbind(d, d); as.integer(r$f)',
    [1, 2, 1, 2],
  ],
  ["taking logarithms", "for (i in 1:8000) log(2); log(1)", 0],
  ["taking logarithms to a base", "for (i in 1:5000) log(8, 2); log(8, 2)", 3],
  ["taking logarithms of one plus a number", "for (i in 1:9600) log1p(0); log1p(0)", 0],
  ["taking binary logarithms", "for (i in 1:9600) log2(8); log2(8)", 3],
  ["taking decimal logarithms", "for (i in 1:9600) log10(100); log10(100)", 2],
  [
    "comparing time differences",
    'x <- as.difftime(1:2, units = "mins"); for (i in 1:350) r <- x > x[1]; r',
    [false, true],
  ],
  [
    "comparing time differences in different units",
    'x <- as.difftime(1:2, units = "mins"); y <- as.difftime(90, units = "secs"); for (i in 1:290) r <- x > y; r',
    [false, true],
  ],
  [
    "finding missing versions",
    'v <- numeric_version(c("1.2", "2")); for (i in 1:10500) is.na(v); is.na(v)',
    [false, false],
  ],
  [
    "looking for a missing version",
    'v <- numeric_version(c("1.2", "2")); for (i in 1:7500) r <- anyNA(v); r',
    false,
  ],
])(
  "stays within the default step budget when %s",
  async (_title, code, expected) => {
    await expect(runtime.eval(code)).resolves.toEqual(expected);
  },
  60_000,
);

it("rejects new rows of a wide matrix column before listing their cells", async () => {
  await expect(
    runtime.eval(
      'd <- data.frame(row.names = character(0)); d$m <- matrix(0, 0, 40000); d[50000, "m"] <- 0',
    ),
  ).rejects.toMatchObject({ code: "NRL4002" });
});

// Work that grows with the rows or columns of a frame has to count against a limit, or a loop could
// hold the browser for minutes before one is reached.
it.each([
  [
    "reading all rows with their own names",
    'd <- data.frame(a = 1:20000, b = 2, row.names = paste0("r", 1:20000))',
    "d[, 1:2]",
    10_000,
  ],
  [
    "reading most rows with their own names",
    'd <- data.frame(a = 1:5000, b = 2, row.names = paste0("r", 1:5000))',
    "d[1:4000, ]",
    30,
  ],
  [
    "reading most rows of one column",
    "d <- data.frame(a = 1:20000, b = 1); k <- rep(c(TRUE, FALSE), c(19999, 1))",
    'd[k, "a"]',
    10,
  ],
  [
    "replacing all of many columns",
    "d <- as.data.frame(rep(list(1:2), 2000)); l <- rep(list(3:4), 2000)",
    "d[] <- l",
    60,
  ],
  ["reading a row of many columns", "d <- as.data.frame(rep(list(1:2), 2000))", "d[1, ]", 60],
  [
    "matching many values to the levels of a factor",
    'f <- factor(paste0("v", 1:4000)); v <- rev(as.character(f)); k <- 1:4000',
    "f[k] <- v",
    30,
  ],
  [
    "replacing a whole column of a long data frame",
    "d <- data.frame(a = 1:50000, b = 1); v <- d$a",
    'd[, "a"] <- v',
    15_000,
  ],
])("bounds a loop that is %s", async (_title, setup, code, most) => {
  await runtime.eval(`${setup}; n <- 0; 0`);
  const start = performance.now();
  await expect(runtime.eval(`repeat { ${code}; n <- n + 1 }`)).rejects.toMatchObject({
    name: "RResourceLimitError",
  });
  expect(performance.now() - start).toBeLessThan(10_000);
  const count = await runtime.eval("n");
  expect(count).toBeGreaterThan(0);
  expect(count).toBeLessThan(most);
});
