import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import PracticeVideo from "./PracticeVideo";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("reads actual pixels, clears stale readings after seeks and keeps a download fallback", () => {
  const pixels = new Uint8ClampedArray(96 * 54 * 4).fill(12);
  const drawImage = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    drawImage,
    getImageData: () => ({ data: pixels }),
  } as unknown as CanvasRenderingContext2D);
  render(<PracticeVideo />);
  fireEvent.click(screen.getByText(/Test a recording/));
  const video = screen.getByLabelText("Synthetic packaging line");
  Object.defineProperty(video, "readyState", { value: 4 });
  fireEvent.timeUpdate(video);
  fireEvent.timeUpdate(video);
  expect(screen.getByText(/low light/)).toBeInTheDocument();
  fireEvent.seeking(video);
  expect(screen.queryByText(/low light/)).toBeNull();
  pixels.fill(250);
  fireEvent.timeUpdate(video);
  fireEvent.timeUpdate(video);
  expect(screen.getByText(/overexposure/)).toBeInTheDocument();
  expect(drawImage).toHaveBeenCalledWith(video, 0, 0, 96, 54);
  fireEvent.error(video);
  expect(screen.getByRole("alert")).toHaveTextContent("download");
  expect(
    screen.getByRole("link", { name: /Download test video/ }),
  ).toHaveAttribute("href", "/assets/venturo-line-test.mp4");
});
