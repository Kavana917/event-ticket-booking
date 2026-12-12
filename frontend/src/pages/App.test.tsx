import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { EventCard } from "./App";
import type { EventItem } from "../api/client";

const base: EventItem = { id:"evt-1", event_code:"NIGHT-1", name:"Summer Sounds", venue:"Riverside Hall", category:"concert", starts_at:"2099-08-01T18:00:00.000Z", ticket_price:250000, seats_available:10 };

describe("book control", () => {
  it("is disabled when the event is sold out", () => {
    render(<EventCard event={{...base,seats_available:0}} user={{id:"u1",name:"A",email:"a@x.com",role:"user"}} notify={()=>{}} index={0}/>);
    expect(screen.getByRole("button",{name:"Sold out"})).toBeDisabled();
  });
  it("is disabled when the event has started", () => {
    render(<EventCard event={{...base,starts_at:"2000-01-01T00:00:00.000Z"}} user={{id:"u1",name:"A",email:"a@x.com",role:"user"}} notify={()=>{}} index={0}/>);
    expect(screen.getByRole("button",{name:"Started"})).toBeDisabled();
  });
});
