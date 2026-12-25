export interface Data {
	language: string;
	name: string;
	at: string;
}

export const arts: Data[] = [
	{
		language: "go",
		name: "ruby_image",
		at: "2024-10-13",
	},
	{
		language: "go",
		name: "move_eye",
		at: "2024-10-13",
	},
	{
		language: "go",
		name: "20250118",
		at: "2025-01-18",
	},
	{
		language: "go",
		name: "sharingan",
		at: "2026-12-25",
	},
	{
		language: "go",
		name: "particle_text",
		at: "2026-12-25",
	},
	{
		language: "go",
		name: "starry_night",
		at: "2026-12-25",
	},
	{
		language: "go",
		name: "glass",
		at: "2026-12-25",
	},
	{
		language: "go",
		name: "lake_of_lights",
		at: "2026-12-25",
	},
];

export function getArtWasm(a: Data) {
	return eval(getArtWasmName(a))
}

export function getArtWasmName(a: Data) {
	return `${a.language}_${a.name}`
}