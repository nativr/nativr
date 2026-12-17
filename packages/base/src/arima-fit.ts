import type { BuiltinInvocation } from "@nativr/runtime";

export interface ArimaOrder {
  readonly ar: number;
  readonly diff: number;
  readonly ma: number;
}

export interface ArimaProfile {
  readonly objective: number;
  readonly sigma2: number;
  readonly logLikelihood: number;
  readonly residuals: Float64Array;
}

export function arimaProfileLikelihood(
  values: Float64Array,
  parameters: Float64Array,
  order: ArimaOrder,
  seasonal: ArimaOrder,
  period: number,
  fitMean: boolean,
  method: string,
  conditioning: number,
  invocation: BuiltinInvocation,
): ArimaProfile {
  const parsed = arimaPolynomials(parameters, order, seasonal, period, fitMean);
  if (
    !isStationaryAutoregression(parsed.nonseasonalAr) ||
    !isStationaryAutoregression(parsed.seasonalAr)
  ) {
    return {
      objective: 1e100,
      sigma2: Number.POSITIVE_INFINITY,
      logLikelihood: Number.NEGATIVE_INFINITY,
      residuals: new Float64Array(values.length),
    };
  }
  const centered = Float64Array.from(values, (value) => value - parsed.mean);
  const residuals = conditionalArmaResiduals(centered, parsed.ar, parsed.ma, invocation);
  if (method === "CSS") {
    const start = Math.min(Math.max(0, conditioning), residuals.length - 1);
    let sumSquares = 0;
    for (let index = start; index < residuals.length; index += 1) {
      sumSquares += residuals[index]! * residuals[index]!;
    }
    const count = residuals.length - start;
    const sigma2 = sumSquares / count;
    const logLikelihood = -0.5 * count * (Math.log(2 * Math.PI * sigma2) + 1);
    return { objective: -logLikelihood, sigma2, logLikelihood, residuals };
  }
  const psi = armaImpulseWeights(parsed.ar, parsed.ma, values.length + 512, invocation);
  const covariance = armaCorrelationMatrix(psi, values.length, invocation);
  const factor = choleskyFactor(covariance);
  if (factor === undefined) {
    return {
      objective: 1e100,
      sigma2: Number.POSITIVE_INFINITY,
      logLikelihood: Number.NEGATIVE_INFINITY,
      residuals,
    };
  }
  const whitened = solveLower(factor, centered);
  let quadratic = 0;
  let logDeterminant = 0;
  for (let index = 0; index < whitened.length; index += 1) {
    quadratic += whitened[index]! * whitened[index]!;
    logDeterminant += 2 * Math.log(factor[index]![index]!);
  }
  const sigma2 = quadratic / values.length;
  const logLikelihood =
    -0.5 * (values.length * (Math.log(2 * Math.PI) + 1 + Math.log(sigma2)) + logDeterminant);
  return { objective: -logLikelihood, sigma2, logLikelihood, residuals };
}

function arimaPolynomials(
  parameters: Float64Array,
  order: ArimaOrder,
  seasonal: ArimaOrder,
  period: number,
  fitMean: boolean,
) {
  let offset = 0;
  const nonseasonalAr = parameters.slice(offset, (offset += order.ar));
  const nonseasonalMa = parameters.slice(offset, (offset += order.ma));
  const seasonalAr = parameters.slice(offset, (offset += seasonal.ar));
  const seasonalMa = parameters.slice(offset, (offset += seasonal.ma));
  const ar = multipliedLagPolynomial(nonseasonalAr, seasonalAr, period, -1);
  const ma = multipliedLagPolynomial(nonseasonalMa, seasonalMa, period, 1);
  return {
    nonseasonalAr,
    seasonalAr,
    ar: Float64Array.from(ar.slice(1), (value) => -value),
    ma: Float64Array.from(ma.slice(1)),
    mean: fitMean ? (parameters[offset] ?? 0) : 0,
  };
}

function multipliedLagPolynomial(
  ordinary: Float64Array,
  seasonal: Float64Array,
  period: number,
  sign: -1 | 1,
): Float64Array {
  const left = new Float64Array(ordinary.length + 1);
  left[0] = 1;
  for (let index = 0; index < ordinary.length; index += 1)
    left[index + 1] = sign * ordinary[index]!;
  const right = new Float64Array(seasonal.length * period + 1);
  right[0] = 1;
  for (let index = 0; index < seasonal.length; index += 1) {
    right[(index + 1) * period] = sign * seasonal[index]!;
  }
  const result = new Float64Array(left.length + right.length - 1);
  for (let leftIndex = 0; leftIndex < left.length; leftIndex += 1) {
    for (let rightIndex = 0; rightIndex < right.length; rightIndex += 1) {
      const resultIndex = leftIndex + rightIndex;
      result[resultIndex] = (result[resultIndex] ?? 0) + left[leftIndex]! * right[rightIndex]!;
    }
  }
  return result;
}

function conditionalArmaResiduals(
  values: Float64Array,
  ar: Float64Array,
  ma: Float64Array,
  invocation: BuiltinInvocation,
): Float64Array {
  const residuals = new Float64Array(values.length);
  for (let index = 0; index < values.length; index += 1) {
    invocation.context.checkpoint();
    let fitted = 0;
    for (let lag = 1; lag <= ar.length && lag <= index; lag += 1) {
      fitted += ar[lag - 1]! * values[index - lag]!;
    }
    for (let lag = 1; lag <= ma.length && lag <= index; lag += 1) {
      fitted += ma[lag - 1]! * residuals[index - lag]!;
    }
    residuals[index] = values[index]! - fitted;
  }
  return residuals;
}

function armaImpulseWeights(
  ar: Float64Array,
  ma: Float64Array,
  length: number,
  invocation: BuiltinInvocation,
): Float64Array {
  const psi = new Float64Array(length);
  psi[0] = 1;
  for (let index = 1; index < length; index += 1) {
    invocation.context.checkpoint();
    let value = index <= ma.length ? ma[index - 1]! : 0;
    for (let lag = 1; lag <= ar.length && lag <= index; lag += 1)
      value += ar[lag - 1]! * psi[index - lag]!;
    psi[index] = value;
  }
  return psi;
}

function armaCorrelationMatrix(
  psi: Float64Array,
  size: number,
  invocation: BuiltinInvocation,
): number[][] {
  const covariance = new Float64Array(size);
  for (let lag = 0; lag < size; lag += 1) {
    let value = 0;
    for (let index = 0; index + lag < psi.length; index += 1)
      value += psi[index]! * psi[index + lag]!;
    covariance[lag] = value;
  }
  return Array.from({ length: size }, (_, row) => {
    invocation.context.checkpoint();
    return Array.from({ length: size }, (_, column) => covariance[Math.abs(row - column)]!);
  });
}

function choleskyFactor(matrix: readonly (readonly number[])[]): number[][] | undefined {
  const size = matrix.length;
  const factor = Array.from({ length: size }, () => Array.from({ length: size }, () => 0));
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column <= row; column += 1) {
      let value = matrix[row]![column]!;
      for (let index = 0; index < column; index += 1)
        value -= factor[row]![index]! * factor[column]![index]!;
      if (row === column) {
        if (!(value > 1e-12) || !Number.isFinite(value)) return undefined;
        factor[row]![column] = Math.sqrt(value);
      } else {
        factor[row]![column] = value / factor[column]![column]!;
      }
    }
  }
  return factor;
}

function solveLower(factor: readonly (readonly number[])[], values: Float64Array): Float64Array {
  const output = new Float64Array(values.length);
  for (let row = 0; row < values.length; row += 1) {
    let value = values[row]!;
    for (let column = 0; column < row; column += 1)
      value -= factor[row]![column]! * output[column]!;
    output[row] = value / factor[row]![row]!;
  }
  return output;
}

export function nelderMead(
  initial: Float64Array,
  objective: (parameters: Float64Array) => number,
  invocation: BuiltinInvocation,
): Float64Array {
  const dimension = initial.length;
  const simplex = [Float64Array.from(initial)];
  for (let index = 0; index < dimension; index += 1) {
    const point = Float64Array.from(initial);
    point[index] =
      (point[index] ?? 0) + (Math.abs(point[index]!) > 1e-8 ? 0.1 * Math.abs(point[index]!) : 0.1);
    simplex.push(point);
  }
  let scores = simplex.map(objective);
  for (let iteration = 0; iteration < 600; iteration += 1) {
    invocation.context.checkpoint();
    const order = simplex
      .map((_, index) => index)
      .sort((left, right) => scores[left]! - scores[right]!);
    const sorted = order.map((index) => simplex[index]!);
    scores = order.map((index) => scores[index]!);
    simplex.splice(0, simplex.length, ...sorted);
    const spread = Math.max(...scores.map((score) => Math.abs(score - scores[0]!)));
    if (spread <= 1e-10 * Math.max(1, Math.abs(scores[0]!))) break;
    const centroid = new Float64Array(dimension);
    for (let point = 0; point < dimension; point += 1) {
      for (let axis = 0; axis < dimension; axis += 1)
        centroid[axis] = (centroid[axis] ?? 0) + simplex[point]![axis]! / dimension;
    }
    const trial = (scale: number) =>
      Float64Array.from(
        centroid,
        (value, axis) => value + scale * (value - simplex[dimension]![axis]!),
      );
    const reflected = trial(1);
    const reflectedScore = objective(reflected);
    if (reflectedScore < scores[0]!) {
      const expanded = trial(2);
      const expandedScore = objective(expanded);
      simplex[dimension] = expandedScore < reflectedScore ? expanded : reflected;
      scores[dimension] = Math.min(expandedScore, reflectedScore);
      continue;
    }
    if (reflectedScore < scores[dimension - 1]!) {
      simplex[dimension] = reflected;
      scores[dimension] = reflectedScore;
      continue;
    }
    const contracted = trial(0.5);
    const contractedScore = objective(contracted);
    if (contractedScore < scores[dimension]!) {
      simplex[dimension] = contracted;
      scores[dimension] = contractedScore;
      continue;
    }
    for (let point = 1; point <= dimension; point += 1) {
      simplex[point] = Float64Array.from(
        simplex[0]!,
        (value, axis) => value + 0.5 * (simplex[point]![axis]! - value),
      );
      scores[point] = objective(simplex[point]!);
    }
  }
  const best = scores.indexOf(Math.min(...scores));
  return Float64Array.from(simplex[best]!);
}

export function numericHessian(
  parameters: Float64Array,
  delta: number,
  evaluate: (parameters: Float64Array) => ArimaProfile,
  invocation: BuiltinInvocation,
): number[][] {
  const size = parameters.length;
  const output = Array.from({ length: size }, () => Array.from({ length: size }, () => 0));
  const center = evaluate(parameters).objective;
  for (let row = 0; row < size; row += 1) {
    invocation.context.checkpoint();
    const rowStep = delta * Math.max(1, Math.abs(parameters[row]!));
    const plus = Float64Array.from(parameters);
    const minus = Float64Array.from(parameters);
    plus[row] = (plus[row] ?? 0) + rowStep;
    minus[row] = (minus[row] ?? 0) - rowStep;
    output[row]![row] =
      (evaluate(plus).objective - 2 * center + evaluate(minus).objective) / (rowStep * rowStep);
    for (let column = 0; column < row; column += 1) {
      const columnStep = delta * Math.max(1, Math.abs(parameters[column]!));
      const pp = Float64Array.from(parameters);
      const pm = Float64Array.from(parameters);
      const mp = Float64Array.from(parameters);
      const mm = Float64Array.from(parameters);
      pp[row] = (pp[row] ?? 0) + rowStep;
      pp[column] = (pp[column] ?? 0) + columnStep;
      pm[row] = (pm[row] ?? 0) + rowStep;
      pm[column] = (pm[column] ?? 0) - columnStep;
      mp[row] = (mp[row] ?? 0) - rowStep;
      mp[column] = (mp[column] ?? 0) + columnStep;
      mm[row] = (mm[row] ?? 0) - rowStep;
      mm[column] = (mm[column] ?? 0) - columnStep;
      const value =
        (evaluate(pp).objective -
          evaluate(pm).objective -
          evaluate(mp).objective +
          evaluate(mm).objective) /
        (4 * rowStep * columnStep);
      output[row]![column] = value;
      output[column]![row] = value;
    }
  }
  return output;
}

export function isStationaryAutoregression(coefficients: Float64Array): boolean {
  let current = Float64Array.from(coefficients);
  for (let order = current.length; order > 0; order -= 1) {
    const reflection = current[order - 1]!;
    if (Math.abs(reflection) >= 1) return false;
    if (order === 1) return true;
    const denominator = 1 - reflection * reflection;
    const previous = new Float64Array(order - 1);
    for (let index = 0; index < order - 1; index += 1) {
      previous[index] = (current[index]! + reflection * current[order - index - 2]!) / denominator;
    }
    current = previous;
  }
  return true;
}

export function differenceValues(values: Float64Array, lag: number): Float64Array {
  if (lag < 1 || lag >= values.length) return new Float64Array(0);
  return Float64Array.from(
    { length: values.length - lag },
    (_, index) => values[index + lag]! - values[index]!,
  );
}

export function arimaParameterNames(
  order: ArimaOrder,
  seasonal: ArimaOrder,
  mean: boolean,
): string[] {
  return [
    ...Array.from({ length: order.ar }, (_, index) => `ar${index + 1}`),
    ...Array.from({ length: order.ma }, (_, index) => `ma${index + 1}`),
    ...Array.from({ length: seasonal.ar }, (_, index) => `sar${index + 1}`),
    ...Array.from({ length: seasonal.ma }, (_, index) => `sma${index + 1}`),
    ...(mean ? ["intercept"] : []),
  ];
}

export function simulateArma(
  autoregressive: Float64Array,
  movingAverage: Float64Array,
  innovations: Float64Array,
  startInnovations: Float64Array,
  invocation: BuiltinInvocation,
): Float64Array {
  const startCount = startInnovations.length;
  const count = innovations.length;
  const total = startCount + count;
  const allInnovations = new Float64Array(total);
  allInnovations.set(startInnovations, 0);
  allInnovations.set(innovations, startCount);
  const simulated = new Float64Array(total);
  for (let index = 0; index < total; index += 1) {
    invocation.context.checkpoint();
    let value = allInnovations[index]!;
    for (let lag = 1; lag <= autoregressive.length; lag += 1) {
      if (index >= lag) value += autoregressive[lag - 1]! * simulated[index - lag]!;
    }
    for (let lag = 1; lag <= movingAverage.length; lag += 1) {
      if (index >= lag) value += movingAverage[lag - 1]! * allInnovations[index - lag]!;
    }
    simulated[index] = value;
  }
  return simulated.slice(startCount);
}
