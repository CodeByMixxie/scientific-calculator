// Solves linear and quadratic equations in x, without eval.
// Every expression is stored as [c, b, a], meaning c + bx + ax²

class EquationError extends Error {}

// Treats leftovers such as 0.1 + 0.2 - 0.3 as exactly 0
function addNumbers(p, q) {
    const sum = p + q;
    return Math.abs(sum) <= 1e-12 * Math.max(Math.abs(p), Math.abs(q)) ? 0 : sum;
}

const constant = (value) => [value, 0, 0];
const isConstant = (p) => p[1] === 0 && p[2] === 0;
const add = (p, q) => p.map((value, i) => addNumbers(value, q[i]));
const negate = (p) => p.map((value) => -value);

function multiply(p, q) {
    const result = [0, 0, 0, 0, 0];
    p.forEach((a, i) => {
        q.forEach((b, j) => {
            result[i + j] = addNumbers(result[i + j], a * b);
        });
    });
    if (result[3] !== 0 || result[4] !== 0) {
        throw new EquationError("Only powers up to x² are supported");
    }
    return result.slice(0, 3);
}

function divide(p, q) {
    if (!isConstant(q)) throw new EquationError("Dividing by x isn't supported");
    if (q[0] === 0) throw new EquationError("Can't divide by zero");
    return p.map((value) => value / q[0]);
}

function power(base, exponent) {
    if (!isConstant(exponent)) throw new EquationError("x can't be used as a power");
    const n = exponent[0];
    if (isConstant(base)) return constant(base[0] ** n);
    if (![0, 1, 2].includes(n)) {
        throw new EquationError("Only powers up to x² are supported");
    }
    if (n === 0) return constant(1);
    return n === 1 ? base : multiply(base, base);
}

// Splits "2x + 3" into ["2", "x", "+", "3"]
function tokenize(text) {
    const pattern = /\s*(\d+\.?\d*|\.\d+|[x()+\-*/^])\s*/y;
    const tokens = [];
    while (pattern.lastIndex < text.length) {
        const match = pattern.exec(text);
        if (!match) throw new EquationError("Use only numbers, x, + - * / ^ and brackets");
        tokens.push(match[1]);
    }
    return tokens;
}

// Reads one side of the equation. Each function handles one level of precedence.
function parse(text) {
    const tokens = tokenize(text);
    let position = 0;
    const peek = () => tokens[position];
    const next = () => tokens[position++];

    // Addition and subtraction
    function expression() {
        let result = term();
        while (peek() === "+" || peek() === "-") {
            const operator = next();
            const right = term();
            result = add(result, operator === "+" ? right : negate(right));
        }
        return result;
    }

    // Multiplication and division, including 2x and 3(x + 1)
    function term() {
        let result = signed();
        while (true) {
            if (peek() === "*") {
                next();
                result = multiply(result, signed());
            } else if (peek() === "/") {
                next();
                result = divide(result, signed());
            } else if (peek() === "x" || peek() === "(") {
                result = multiply(result, exponentiation());
            } else {
                return result;
            }
        }
    }

    // A leading + or -, so that -x^2 means -(x^2)
    function signed() {
        if (peek() === "-") {
            next();
            return negate(signed());
        }
        if (peek() === "+") {
            next();
            return signed();
        }
        return exponentiation();
    }

    function exponentiation() {
        const base = atom();
        if (peek() !== "^") return base;
        next();
        return power(base, signed());
    }

    // A number, x, or a bracketed expression
    function atom() {
        const token = next();
        if (token === "x") return [0, 1, 0];
        if (token === "(") {
            const inside = expression();
            if (next() !== ")") throw new EquationError("A bracket is missing");
            return inside;
        }
        if (token !== undefined && !Number.isNaN(Number(token))) {
            return constant(Number(token));
        }
        throw new EquationError("The equation looks incomplete");
    }

    const result = expression();
    if (position < tokens.length) throw new EquationError("Check the equation for typos");
    return result;
}

const format = (value) => String(Number(value.toPrecision(10)) || 0);

// Takes text such as "x^2 - 5x + 6 = 0" and returns the answer as text
export function solveEquation(input) {
    // Accept the symbols people commonly paste
    const text = input
        .toLowerCase()
        .replaceAll("²", "^2")
        .replaceAll("×", "*")
        .replaceAll("÷", "/")
        .replaceAll("−", "-")
        .trim();

    const sides = text.split("=");
    if (sides.length !== 2 || !sides[0].trim() || !sides[1].trim()) {
        return "Enter an equation with one = sign";
    }
    if (!text.includes("x")) return "Include x in the equation";

    try {
        // Move everything to the left: ax² + bx + c = 0
        const [c, b, a] = add(parse(sides[0]), negate(parse(sides[1])));
        if (![a, b, c].every(Number.isFinite)) return "The numbers are too large";

        if (a === 0) {
            if (b === 0) return c === 0 ? "Every x is a solution" : "No solution";
            return `x = ${format(-c / b)}`;
        }

        let d = b * b - 4 * a * c; // the discriminant
        if (Math.abs(d) <= 1e-12 * Math.max(b * b, Math.abs(4 * a * c))) d = 0;

        if (d === 0) return `x = ${format(-b / (2 * a))}`;

        if (d < 0) {
            const real = format(-b / (2 * a));
            const imaginary = format(Math.sqrt(-d) / Math.abs(2 * a));
            return `x = ${real} ± ${imaginary}i`;
        }

        // This form of the quadratic formula loses less precision
        const q = -(b + (b < 0 ? -1 : 1) * Math.sqrt(d)) / 2;
        const roots = [q / a, c / q].sort((m, n) => m - n);
        return `x = ${format(roots[0])} or x = ${format(roots[1])}`;
    } catch (error) {
        if (error instanceof EquationError) return error.message;
        throw error;
    }
}