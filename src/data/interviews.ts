// Entrevistas em vídeo de /enya-interviews/, usadas nos dados estruturados.
export interface Interview {
	/** Código do vídeo no YouTube. */
	id: string;
	name: string;
	uploadDate: string;
	seconds: number;
	anchor: string;
}

export const interviews: Interview[] = [
	{ id: "W1J4Yv4gwQs", name: "Making Dark Sky Island", uploadDate: "2015-11-25T07:41:40-08:00", seconds: 610, anchor: "making_of" },
	{ id: "x74kTbUreQQ", name: "Enya introduces Dark Sky Island", uploadDate: "2015-10-13T10:56:31-07:00", seconds: 107, anchor: "introduction" },
	{ id: "DxceVqTzm_M", name: "Roma Ryan on \"Echoes in Rain\"", uploadDate: "2015-10-20T10:17:12-07:00", seconds: 69, anchor: "roma_echoes" },
	{ id: "HfsUk8-LyUw", name: "Enya on \"Even in the Shadows\"", uploadDate: "2016-02-12T04:07:18-08:00", seconds: 105, anchor: "even_in_the_shadows" },
	{ id: "G3G2GkQTd-k", name: "Associated Press: a musical journey", uploadDate: "2015-12-22T09:52:26-08:00", seconds: 127, anchor: "associated_press" },
	{ id: "zhMSqp5Ho7I", name: "Top Billing, South Africa", uploadDate: "2015-12-18T04:08:27-08:00", seconds: 348, anchor: "top_billing" },
	{ id: "sNA3uv9BseM", name: "This Morning, United Kingdom", uploadDate: "2016-03-02T06:14:07-08:00", seconds: 344, anchor: "this_morning" },
	{ id: "yw_3o3vHdh0", name: "ECHO Awards, Germany", uploadDate: "2016-04-07T12:26:12-07:00", seconds: 171, anchor: "echo" },
	{ id: "znmQhptP8VA", name: "A guide to And Winter Came...", uploadDate: "2009-10-29T14:31:58-07:00", seconds: 729, anchor: "and_winter_came" },
];
