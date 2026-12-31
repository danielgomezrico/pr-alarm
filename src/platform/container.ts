import { createContainer, type Token, token } from "ditox";

export type Makers<Services extends object> = { [Name in keyof Services]: (services: Services) => Services[Name] };

export function containerOf<Services extends object>(
	makers: Makers<Services>,
	replacements: Partial<Services> = {},
): Services {
	const inner = createContainer();
	const services = {} as Services;
	const building: string[] = [];
	for (const name of Object.keys(makers) as (keyof Services & string)[]) {
		const key: Token<Services[typeof name]> = token(name);
		const replacement = replacements[name];
		if (replacement === undefined)
			inner.bindFactory(key, () => {
				if (building.includes(name)) throw new Error(`a circle of services: ${[...building, name].join(" -> ")}`);
				building.push(name);
				const made = makers[name](services);
				building.pop();
				return made;
			});
		else inner.bindValue(key, replacement);
		Object.defineProperty(services, name, { enumerable: true, get: () => inner.resolve(key) });
	}
	return services;
}
