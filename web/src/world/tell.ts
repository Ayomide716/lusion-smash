import type { News } from "./engine";

/** Let the room know about something on the page: a field filled, a name pressed. */
export const tellRoom = (news: News) => dispatchEvent(new CustomEvent("room", { detail: news }));
