type Level = "d" | "w" | "e";
export type Facts = Record<string, unknown>;
export interface Line {
	level: Level;
	message: string;
	facts: Facts;
}
type Output = (line: Line) => void;
export interface LogSettings {
	level: Level | "off";
	outputs: readonly Output[];
}

const RANK: Record<Level | "off", number> = { d: 0, w: 1, e: 2, off: 3 };

const printer: Record<Level, (text: string, facts: Facts) => void> = {
	d: (text, facts) => console.debug(text, facts),
	w: (text, facts) => console.warn(text, facts),
	e: (text, facts) => console.error(text, facts),
};

const consoleOutput: Output = ({ level, message, facts }) => printer[level](`PR Alarm: ${message}`, facts);

let settings: LogSettings = { level: "w", outputs: [consoleOutput] };

export function setUpLog(next: Partial<LogSettings>): LogSettings {
	const before = settings;
	settings = { ...settings, ...next };
	return before;
}

function write(level: Level, message: string, facts: Facts): void {
	if (RANK[level] < RANK[settings.level]) return;
	for (const output of settings.outputs)
		try {
			output({ level, message, facts });
		} catch (error) {
			if (output !== consoleOutput) printer.e("PR Alarm: a log output failed", { error });
		}
}

export const d = (message: string, facts: Facts = {}): void => write("d", message, facts);

export const w = (message: string, facts: Facts = {}): void => write("w", message, facts);

export const e = (message: string, error: unknown, facts: Facts = {}): void => write("e", message, { ...facts, error });
