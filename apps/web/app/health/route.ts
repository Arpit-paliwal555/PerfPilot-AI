import { health } from "@perfpilot/shared";
export function GET() {
  return Response.json(health("web"));
}
