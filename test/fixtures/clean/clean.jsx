import { light, space } from "@nuhk-dev/style/theme";
// style={{ padding: 8 }} in a comment is fine
const card = { backgroundColor: light.surface, padding: space.s4 };
export function Card({ status }) {
  const tone = status === "red" ? "crit" : "good";
  return <div style={card} className={tone}>Hi</div>;
}
