
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi
} from "vitest";

import type {
  Object3DTransformPayload
} from "@projection/shared";

import {
  TransformScheduler
} from "../src/services/transform-scheduler.service";

const INTERVAL_MS = 50;

const SESSION_A = "session-a";
const SESSION_B = "session-b";

const OBJECT_A = "object-a";
const OBJECT_B = "object-b";

/**
 * Genera una transformación para las pruebas.
 *
 * El valor de position.x permite identificar
 * cada actualización de manera independiente.
 */
function createPayload(
  value: number,
  sessionId = SESSION_A,
  objectId = OBJECT_A
): Object3DTransformPayload {
  return {
    sessionId,
    objectId,
    transform: {
      position: {
        x: value,
        y: 0,
        z: 0
      },
      rotation: {
        x: 0,
        y: 0,
        z: 0
      },
      scale: {
        x: 1,
        y: 1,
        z: 1
      }
    }
  };
}

describe("TransformScheduler", () => {
  let scheduler: TransformScheduler;

  beforeEach(() => {
    vi.useFakeTimers();

    vi.setSystemTime(
      new Date("2026-01-01T00:00:00.000Z")
    );

    scheduler = new TransformScheduler(
      INTERVAL_MS
    );
  });

  afterEach(() => {
    scheduler.clear();

    vi.clearAllTimers();
    vi.useRealTimers();
  });

  /**
   * TS-01
   */
  it("sends the first transform immediately", () => {
    const send = vi.fn();

    const payload = createPayload(1);

    scheduler.schedule(payload, send);

    expect(send).toHaveBeenCalledTimes(1);

    expect(send).toHaveBeenCalledWith(
      payload
    );
  });

  /**
   * TS-02
   */
  it("respects the configured transmission interval", () => {
    const send = vi.fn();

    scheduler.schedule(
      createPayload(1),
      send
    );

    vi.advanceTimersByTime(10);

    scheduler.schedule(
      createPayload(2),
      send
    );

    expect(send).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(39);

    expect(send).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(1);

    expect(send).toHaveBeenCalledTimes(2);

    expect(send).toHaveBeenLastCalledWith(
      createPayload(2)
    );
  });

  /**
   * TS-03
   */
  it("preserves only the latest pending transform", () => {
    const send = vi.fn();

    scheduler.schedule(
      createPayload(1),
      send
    );

    vi.advanceTimersByTime(10);

    scheduler.schedule(
      createPayload(2),
      send
    );

    vi.advanceTimersByTime(10);

    scheduler.schedule(
      createPayload(3),
      send
    );

    vi.advanceTimersByTime(10);

    scheduler.schedule(
      createPayload(4),
      send
    );

    expect(send).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(20);

    expect(send).toHaveBeenCalledTimes(2);

    expect(send).toHaveBeenLastCalledWith(
      createPayload(4)
    );

    expect(send).not.toHaveBeenCalledWith(
      createPayload(2)
    );

    expect(send).not.toHaveBeenCalledWith(
      createPayload(3)
    );
  });

  /**
   * TS-04
   */
  it("sends the trailing transform without additional input", () => {
    const send = vi.fn();

    scheduler.schedule(
      createPayload(1),
      send
    );

    vi.advanceTimersByTime(20);

    scheduler.schedule(
      createPayload(2),
      send
    );

    vi.advanceTimersByTime(30);

    expect(send).toHaveBeenCalledTimes(2);

    expect(send).toHaveBeenLastCalledWith(
      createPayload(2)
    );

    vi.advanceTimersByTime(500);

    expect(send).toHaveBeenCalledTimes(2);
  });

  /**
   * TS-05
   */
  it("maintains independent intervals for different objects", () => {
    const send = vi.fn();

    scheduler.schedule(
      createPayload(1, SESSION_A, OBJECT_A),
      send
    );

    vi.advanceTimersByTime(10);

    scheduler.schedule(
      createPayload(2, SESSION_A, OBJECT_B),
      send
    );

    expect(send).toHaveBeenCalledTimes(2);

    scheduler.schedule(
      createPayload(3, SESSION_A, OBJECT_A),
      send
    );

    scheduler.schedule(
      createPayload(4, SESSION_A, OBJECT_B),
      send
    );

    vi.advanceTimersByTime(40);

    expect(send).toHaveBeenCalledTimes(3);

    expect(send).toHaveBeenLastCalledWith(
      createPayload(3, SESSION_A, OBJECT_A)
    );

    vi.advanceTimersByTime(10);

    expect(send).toHaveBeenCalledTimes(4);

    expect(send).toHaveBeenLastCalledWith(
      createPayload(4, SESSION_A, OBJECT_B)
    );
  });

  /**
   * TS-06
   */
  it("maintains independent intervals for different sessions", () => {
    const send = vi.fn();

    scheduler.schedule(
      createPayload(1, SESSION_A, OBJECT_A),
      send
    );

    vi.advanceTimersByTime(10);

    scheduler.schedule(
      createPayload(2, SESSION_B, OBJECT_A),
      send
    );

    expect(send).toHaveBeenCalledTimes(2);

    scheduler.schedule(
      createPayload(3, SESSION_A, OBJECT_A),
      send
    );

    scheduler.schedule(
      createPayload(4, SESSION_B, OBJECT_A),
      send
    );

    vi.advanceTimersByTime(40);

    expect(send).toHaveBeenCalledTimes(3);

    expect(send).toHaveBeenLastCalledWith(
      createPayload(3, SESSION_A, OBJECT_A)
    );

    vi.advanceTimersByTime(10);

    expect(send).toHaveBeenCalledTimes(4);

    expect(send).toHaveBeenLastCalledWith(
      createPayload(4, SESSION_B, OBJECT_A)
    );
  });

  /**
   * TS-07
   */
  it("cancels pending transforms for a specific object", () => {
    const send = vi.fn();

    scheduler.schedule(
      createPayload(1),
      send
    );

    vi.advanceTimersByTime(10);

    scheduler.schedule(
      createPayload(2),
      send
    );

    scheduler.cancel(
      SESSION_A,
      OBJECT_A
    );

    vi.advanceTimersByTime(500);

    expect(send).toHaveBeenCalledTimes(1);

    expect(send).not.toHaveBeenCalledWith(
      createPayload(2)
    );

    expect(vi.getTimerCount()).toBe(0);
  });

  /**
   * TS-08
   */
  it("does not affect other objects when cancelling a transform", () => {
    const send = vi.fn();

    scheduler.schedule(
      createPayload(1, SESSION_A, OBJECT_A),
      send
    );

    scheduler.schedule(
      createPayload(2, SESSION_A, OBJECT_B),
      send
    );

    vi.advanceTimersByTime(10);

    scheduler.schedule(
      createPayload(3, SESSION_A, OBJECT_A),
      send
    );

    scheduler.schedule(
      createPayload(4, SESSION_A, OBJECT_B),
      send
    );

    scheduler.cancel(
      SESSION_A,
      OBJECT_A
    );

    vi.advanceTimersByTime(40);

    expect(send).toHaveBeenCalledTimes(3);

    expect(send).not.toHaveBeenCalledWith(
      createPayload(3, SESSION_A, OBJECT_A)
    );

    expect(send).toHaveBeenLastCalledWith(
      createPayload(4, SESSION_A, OBJECT_B)
    );
  });

  /**
   * TS-09
   */
  it("clears all pending transforms and timers", () => {
    const send = vi.fn();

    scheduler.schedule(
      createPayload(1, SESSION_A, OBJECT_A),
      send
    );

    scheduler.schedule(
      createPayload(2, SESSION_B, OBJECT_B),
      send
    );

    vi.advanceTimersByTime(10);

    scheduler.schedule(
      createPayload(3, SESSION_A, OBJECT_A),
      send
    );

    scheduler.schedule(
      createPayload(4, SESSION_B, OBJECT_B),
      send
    );

    expect(vi.getTimerCount()).toBe(2);

    scheduler.clear();

    expect(vi.getTimerCount()).toBe(0);

    vi.advanceTimersByTime(1000);

    expect(send).toHaveBeenCalledTimes(2);
  });

  /**
   * TS-10
   */
  it("can be reused immediately after being cleared", () => {
    const send = vi.fn();

    scheduler.schedule(
      createPayload(1),
      send
    );

    vi.advanceTimersByTime(10);

    scheduler.schedule(
      createPayload(2),
      send
    );

    scheduler.clear();

    scheduler.schedule(
      createPayload(3),
      send
    );

    expect(send).toHaveBeenCalledTimes(2);

    expect(send).toHaveBeenLastCalledWith(
      createPayload(3)
    );

    vi.advanceTimersByTime(500);

    expect(send).toHaveBeenCalledTimes(2);
  });

  /**
   * TS-11
   */
  it("handles a burst of 100 transforms without losing the latest value", () => {
    const send = vi.fn();

    for (let index = 1; index <= 100; index++) {
      scheduler.schedule(
        createPayload(index),
        send
      );
    }

    expect(send).toHaveBeenCalledTimes(1);

    expect(vi.getTimerCount()).toBe(1);

    vi.advanceTimersByTime(50);

    expect(send).toHaveBeenCalledTimes(2);

    expect(send).toHaveBeenNthCalledWith(
      1,
      createPayload(1)
    );

    expect(send).toHaveBeenNthCalledWith(
      2,
      createPayload(100)
    );

    expect(vi.getTimerCount()).toBe(0);
  });

  /**
   * TS-12
   */
  it.each([
    0,
    -1,
    -50,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY
  ])(
    "rejects an invalid interval: %s",
    (interval) => {
      expect(
        () => new TransformScheduler(interval)
      ).toThrow(
        "Transform interval must be greater than zero"
      );
    }
  );

  /**
   * TS-13
   */
  it("sends immediately when the previous interval has elapsed", () => {
    const send = vi.fn();

    scheduler.schedule(
      createPayload(1),
      send
    );

    vi.advanceTimersByTime(100);

    scheduler.schedule(
      createPayload(2),
      send
    );

    expect(send).toHaveBeenCalledTimes(2);

    expect(vi.getTimerCount()).toBe(0);
  });

  /**
   * TS-14
   */
  it("can cancel an unknown object safely", () => {
    expect(() => {
      scheduler.cancel(
        SESSION_A,
        "unknown-object"
      );
    }).not.toThrow();
  });

  /**
   * TS-15
   */
  it("can clear an empty scheduler safely", () => {
    expect(() => {
      scheduler.clear();
      scheduler.clear();
    }).not.toThrow();

    expect(vi.getTimerCount()).toBe(0);
  });

  /**
   * TS-16
   */
  it("uses the sender associated with the latest pending transform", () => {
    const firstSender = vi.fn();
    const secondSender = vi.fn();
    const thirdSender = vi.fn();

    scheduler.schedule(
      createPayload(1),
      firstSender
    );

    vi.advanceTimersByTime(10);

    scheduler.schedule(
      createPayload(2),
      secondSender
    );

    vi.advanceTimersByTime(10);

    scheduler.schedule(
      createPayload(3),
      thirdSender
    );

    vi.advanceTimersByTime(30);

    expect(firstSender).toHaveBeenCalledTimes(1);

    expect(secondSender).not.toHaveBeenCalled();

    expect(thirdSender).toHaveBeenCalledTimes(1);

    expect(thirdSender).toHaveBeenCalledWith(
      createPayload(3)
    );
  });

  /**
   * TS-17
   */
  it("starts a new interval after cancelling an object", () => {
    const send = vi.fn();

    scheduler.schedule(
      createPayload(1),
      send
    );

    vi.advanceTimersByTime(10);

    scheduler.schedule(
      createPayload(2),
      send
    );

    scheduler.cancel(
      SESSION_A,
      OBJECT_A
    );

    scheduler.schedule(
      createPayload(3),
      send
    );

    expect(send).toHaveBeenCalledTimes(2);

    expect(send).toHaveBeenLastCalledWith(
      createPayload(3)
    );

    vi.advanceTimersByTime(500);

    expect(send).toHaveBeenCalledTimes(2);
  });

  /**
   * TS-18
   */
  it("does not cancel the same object in a different session", () => {
    const send = vi.fn();

    scheduler.schedule(
      createPayload(1, SESSION_A, OBJECT_A),
      send
    );

    scheduler.schedule(
      createPayload(2, SESSION_B, OBJECT_A),
      send
    );

    vi.advanceTimersByTime(10);

    scheduler.schedule(
      createPayload(3, SESSION_A, OBJECT_A),
      send
    );

    scheduler.schedule(
      createPayload(4, SESSION_B, OBJECT_A),
      send
    );

    scheduler.cancel(
      SESSION_A,
      OBJECT_A
    );

    vi.advanceTimersByTime(40);

    expect(send).toHaveBeenCalledTimes(3);

    expect(send).not.toHaveBeenCalledWith(
      createPayload(3, SESSION_A, OBJECT_A)
    );

    expect(send).toHaveBeenLastCalledWith(
      createPayload(4, SESSION_B, OBJECT_A)
    );
  });
});
