// Higher number = calculated first
const PRECEDENCE = { "+": 1, "-": 1, "*": 2, "/": 2, "^": 3, root: 3 };

const SYMBOLS = { "+": "+", "-": "−", "*": "×", "/": "÷", "^": "^", root: "ʸ√", "(": "(" };

const MAX_DIGITS = 15;

// Rounds away floating point noise, e.g. 0.1 + 0.2 shows as 0.3
function format(value) {
    return String(Number(value.toPrecision(12)));
}

// Does one operation between two numbers
function operate(a, operator, b) {
    let result;

    switch (operator) {
        case "+": result = a + b; break;
        case "-": result = a - b; break;
        case "*": result = a * b; break;
        case "/": result = a / b; break;
        case "^": result = a ** b; break;
        case "root":
            if (b === 0) result = NaN;
            // Odd roots of negative numbers are allowed, e.g. cube root of -8
            else if (a < 0 && Math.abs(b % 2) === 1) result = -((-a) ** (1 / b));
            else result = a ** (1 / b);
            break;
    }

    if (!Number.isFinite(result)) {
        throw new RangeError("Math error");
    }
    return result;
}

// Solves a list such as [2, "+", 3, "*", 4] using operator precedence (no eval)
function evaluate(tokens) {
    const numbers = [];
    const operators = [];

    const applyTop = () => {
        const b = numbers.pop();
        const a = numbers.pop();
        numbers.push(operate(a, operators.pop(), b));
    };

    for (const token of tokens) {
        if (typeof token === "number") {
            numbers.push(token);
            continue;
        }

        // First solve any earlier operators that are at least as strong.
        // Powers are the exception: 2^3^2 is solved from the right.
        while (operators.length) {
            const top = PRECEDENCE[operators.at(-1)];
            const next = PRECEDENCE[token];
            if (top > next || (top === next && token !== "^")) applyTop();
            else break;
        }
        operators.push(token);
    }

    while (operators.length) applyTop();
    return numbers[0];
}

function factorial(n) {
    // 171! is too large for a JavaScript number
    if (!Number.isInteger(n) || n < 0 || n > 170) return NaN;
    let result = 1;
    for (let i = 2; i <= n; i++) result *= i;
    return result;
}

// export - Make this class available to other JS modules
export class Calculator {
    // Private variables
    #entry = "0";          // the number on the display
    #tokens = [];          // the expression built so far
    #mode = "waiting";     // "waiting", "typing", "value" or "result"
    #history = "";         // last finished expression
    #degrees = true;
    #memory = 0;

    // ---------- Getters used by the display ----------
    get displayValue() {
        if (this.#mode === "typing" || this.#hasError) return this.#entry;
        return format(Number(this.#entry));
    }

    get expression() {
        if (this.#tokens.length === 0) return this.#history;
        return this.#tokens
            .map((t) => (typeof t === "number" ? format(t) : SYMBOLS[t]))
            .join(" ");
    }

    get angleMode() {
        return this.#degrees ? "Deg" : "Rad";
    }

    get hasMemory() {
        return this.#memory !== 0;
    }

    get #hasError() {
        return this.#entry === "Error";
    }

    // ---------- Typing ----------
    inputNumber(number) {
        if (this.#mode !== "typing") {
            this.#startTyping(number);
            return;
        }
        if (this.#entry.replace(/\D/g, "").length >= MAX_DIGITS) return;

        if (this.#entry === "0") this.#entry = number;
        else if (this.#entry === "-0") this.#entry = "-" + number;
        else this.#entry += number;
    }

    inputDecimal() {
        if (this.#mode !== "typing") {
            this.#startTyping("0.");
            return;
        }
        if (!this.#entry.includes(".")) this.#entry += ".";
    }

    backspace() {
        if (this.#mode !== "typing") return;
        this.#entry = this.#entry.slice(0, -1);
        if (this.#entry === "" || this.#entry === "-") this.#entry = "0";
    }

    toggleSign() {
        if (this.#hasError) return;
        if (this.#mode === "waiting") {
            this.#startTyping("-0");
            return;
        }
        this.#entry = this.#entry.startsWith("-")
            ? this.#entry.slice(1)
            : "-" + this.#entry;
        if (this.#mode === "result") this.#mode = "value";
    }

    // ---------- Operators and brackets ----------
    setOperator(operator) {
        if (this.#hasError) return;
        const last = this.#tokens.at(-1);

        if (this.#mode === "waiting" && last !== undefined) {
            // Pressing a second operator replaces the first
            if (last !== "(") this.#tokens[this.#tokens.length - 1] = operator;
            return;
        }
        this.#tokens.push(Number(this.#entry), operator);
        this.#mode = "waiting";
    }

    openBracket() {
        if (this.#hasError) this.#entry = "0";
        // A number followed by "(" means multiply, e.g. 2(3 + 1)
        if (this.#mode === "typing" || this.#mode === "value") {
            this.#tokens.push(Number(this.#entry), "*");
        }
        this.#tokens.push("(");
        this.#mode = "waiting";
    }

    closeBracket() {
        if (this.#hasError || !this.#tokens.includes("(")) return;

        if (this.#mode !== "waiting") this.#tokens.push(Number(this.#entry));
        else if (this.#tokens.at(-1) === "(") return; // nothing inside yet
        else this.#tokens.pop(); // drop a trailing operator

        this.#attempt(() => {
            this.#entry = String(this.#solveLastBracket());
            this.#mode = "value";
        });
    }

    calculate() {
        if (this.#hasError || this.#tokens.length === 0) return;

        if (this.#mode !== "waiting") {
            this.#tokens.push(Number(this.#entry));
        } else {
            // Drop unfinished operators and brackets at the end
            while (this.#tokens.length && typeof this.#tokens.at(-1) !== "number") {
                this.#tokens.pop();
            }
        }
        if (this.#tokens.length === 0) {
            this.#mode = "result";
            return;
        }

        const history = `${this.expression} =`;

        this.#attempt(() => {
            // Any brackets left open are closed automatically
            while (this.#tokens.includes("(")) {
                this.#tokens.push(this.#solveLastBracket());
            }
            this.#entry = String(evaluate(this.#tokens));
            this.#tokens = [];
            this.#history = history;
            this.#mode = "result";
        });
    }

    // ---------- Scientific functions ----------
    applyFunction(name) {
        if (this.#hasError) return;
        const x = Number(this.#entry);
        const toRadians = this.#degrees ? Math.PI / 180 : 1;
        const fromRadians = this.#degrees ? 180 / Math.PI : 1;
        // Treats results like sin(180°) = 0.00000000000000012 as 0
        const clean = (v) => (Math.abs(v) < 1e-12 ? 0 : v);

        const functions = {
            square: () => x ** 2,
            cube: () => x ** 3,
            sqrt: () => Math.sqrt(x),
            cbrt: () => Math.cbrt(x),
            reciprocal: () => 1 / x,
            abs: () => Math.abs(x),
            exp: () => Math.exp(x),
            tenPower: () => 10 ** x,
            ln: () => Math.log(x),
            log: () => Math.log10(x),
            factorial: () => factorial(x),
            percent: () => x / 100,
            sin: () => clean(Math.sin(x * toRadians)),
            cos: () => clean(Math.cos(x * toRadians)),
            // tan is undefined where cos is 0, e.g. 90°
            tan: () => clean(Math.cos(x * toRadians)) === 0
                ? NaN
                : clean(Math.tan(x * toRadians)),
            asin: () => Math.asin(x) * fromRadians,
            acos: () => Math.acos(x) * fromRadians,
            atan: () => Math.atan(x) * fromRadians,
        };

        const result = functions[name]();
        if (!Number.isFinite(result)) {
            this.#showError();
            return;
        }
        this.#setValue(result);
    }

    insertConstant(name) {
        this.#setValue(name === "pi" ? Math.PI : Math.E);
    }

    random() {
        this.#setValue(Math.random());
    }

    toggleAngle() {
        this.#degrees = !this.#degrees;
    }

    // ---------- Memory ----------
    memoryAdd() {
        this.#changeMemory(1);
    }

    memorySubtract() {
        this.#changeMemory(-1);
    }

    memoryRecall() {
        this.#setValue(this.#memory);
    }

    memoryClear() {
        this.#memory = 0;
    }

    // AC keeps the angle mode and memory
    clear() {
        this.#entry = "0";
        this.#tokens = [];
        this.#mode = "waiting";
        this.#history = "";
    }

    // ---------- Private helpers ----------
    #startTyping(text) {
        if (this.#tokens.length === 0) this.#history = "";
        this.#entry = text;
        this.#mode = "typing";
    }

    #setValue(value) {
        if (this.#tokens.length === 0) this.#history = "";
        this.#entry = String(value);
        this.#mode = "value";
    }

    #changeMemory(direction) {
        if (this.#hasError) return;
        this.#memory += direction * Number(this.#entry);
        if (this.#mode === "typing") this.#mode = "value";
    }

    // Removes the innermost open bracket and returns its answer
    #solveLastBracket() {
        const group = this.#tokens.splice(this.#tokens.lastIndexOf("("));
        return evaluate(group.slice(1));
    }

    #attempt(action) {
        try {
            action();
        } catch (error) {
            if (!(error instanceof RangeError)) throw error;
            this.#showError();
        }
    }

    #showError() {
        this.#entry = "Error";
        this.#tokens = [];
        this.#history = "";
        this.#mode = "result";
    }
}
