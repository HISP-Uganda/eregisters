import dayjs from "dayjs";
import { describe, expect, it } from "vitest";
import type { FlattenedEnrollment, FlattenedEvent, FlattenedTrackedEntity } from "@/schemas";
import { childVisit, insertChildVisit, newbornAttributes, newbornFirstVisit } from "@/screens/main-event-capture/newborn";
import { showsFollowUpStage } from "@/screens/main-event-capture/visit-tabs";

const mother = {
    trackedEntity: "mum",
    orgUnit: "ou",
    attributes: {
        KSq9EyZ8ZFi: "Jane",
        TWPNbc9O2nK: "Doe",
        XjgpfkoxffK: "Village A",
        W87HAtUHJjB: "",
        hPGgzWsb14m: "0772000000",
    },
} as unknown as FlattenedTrackedEntity;

describe("newbornAttributes", () => {
    it("copies the mother's address, joins her name, and takes the birth date from the visit", () => {
        const attributes = newbornAttributes(mother, {
            KJ2V2JlOxFi: dayjs("2026-09-01"),
            occurredAt: "2026-09-02",
        });
        expect(attributes).toEqual({
            XjgpfkoxffK: "Village A",
            Y3DE5CZWySr: "2026-09-01",
            P6Kp91wfCWy: "Jane Doe",
            ACgDjRCyX8r: "0772000000",
            lpAaZa1cKCB: "Village A",
            sOBCVNIm1kX: "Village A",
            enrolledAt: "2026-09-02",
            N6Y4aCbmHHt: "National",
        });
    });

    it("keeps a date of birth given as text", () => {
        expect(newbornAttributes(mother, { KJ2V2JlOxFi: "2026-08-30" }).Y3DE5CZWySr).toBe("2026-08-30");
    });
});

describe("newbornFirstVisit", () => {
    it("rejects creation without a date instead of defaulting to today", () => {
        expect(() => newbornFirstVisit({} as FlattenedEnrollment, {}, "mumVisit"))
            .toThrow("parent visit date");
    });

    it("is a newborn child-health visit under the mother's visit, dated at enrollment", () => {
        const enrollment = {
            enrollment: "en",
            trackedEntity: "baby",
            program: "ueBhWkWll5v",
            orgUnit: "ou",
        } as FlattenedEnrollment;
        const visit = newbornFirstVisit(enrollment, { enrolledAt: "2026-09-02" }, "mumVisit");
        expect(visit).toMatchObject({
            occurredAt: "2026-09-02",
            trackedEntity: "baby",
            enrollment: "en",
            programStage: "K2nxbE9ubSs",
            parentEvent: "mumVisit",
            dataValues: {
                occurredAt: "2026-09-02",
                UuxHHVp5CnF: "Newborn",
                mrKZWf2WMIC: "Child Health Services",
            },
        });
    });
});

describe("childVisit", () => {
    const childEnrollment = {
        enrollment: "babyEn",
        trackedEntity: "baby",
        program: "ueBhWkWll5v",
        orgUnit: "ou",
    } as FlattenedEnrollment;

    it("files a postnatal visit under the child's own enrollment and the mother's visit", () => {
        const visit = childVisit(childEnrollment, "2026-12-15", "Postnatal", "mumVisit");
        expect(visit).toMatchObject({
            occurredAt: "2026-12-15",
            trackedEntity: "baby",
            enrollment: "babyEn",
            parentEvent: "mumVisit",
            dataValues: { occurredAt: "2026-12-15", UuxHHVp5CnF: "Postnatal" },
        });
    });

    it("takes an unsaved visit date straight from the form", () => {
        const visit = childVisit(childEnrollment, dayjs("2026-12-14"), "Postnatal", "mumVisit");
        expect(visit.dataValues.occurredAt).toBe("2026-12-14");
    });

    it("refuses without a visit date", () => {
        expect(() => childVisit(childEnrollment, undefined, "Postnatal", "mumVisit")).toThrow("parent visit date");
    });
});

describe("insertChildVisit", () => {
    const childEnrollment = {
        enrollment: "babyEn",
        trackedEntity: "baby",
        program: "ueBhWkWll5v",
        orgUnit: "ou",
    } as FlattenedEnrollment;

    /** A collection whose inserts show in toArray at once, like an optimistic insert. */
    const fakeEvents = (rows: FlattenedEvent[] = []) => {
        const events = {
            rows,
            get toArray() { return events.rows; },
            insert: (event: FlattenedEvent) => {
                events.rows = [...events.rows, event];
                return { isPersisted: { promise: Promise.resolve() } };
            },
        };
        return events;
    };

    it("adds one child visit when the visit tab and the newborn popup both add one", async () => {
        const events = fakeEvents();
        // The newborn tab and the newborn popup each add the child's visit, without awaiting the other.
        await Promise.all([
            insertChildVisit(events, childVisit(childEnrollment, "2026-12-16", "Newborn", "mumVisit")),
            insertChildVisit(events, newbornFirstVisit(childEnrollment, { enrolledAt: "2026-12-16" }, "mumVisit")),
        ]);
        expect(events.rows).toHaveLength(1);
    });

    it("adds a visit when the child's only one under this visit was deleted", async () => {
        const deleted = { ...childVisit(childEnrollment, "2026-12-16", "Newborn", "mumVisit"), syncStatus: "deleted" } as FlattenedEvent;
        const events = fakeEvents([deleted]);
        await insertChildVisit(events, childVisit(childEnrollment, "2026-12-16", "Newborn", "mumVisit"));
        expect(events.rows.filter((e) => e.syncStatus !== "deleted")).toHaveLength(1);
    });

    it("adds a visit for the child under another visit", async () => {
        const events = fakeEvents([childVisit(childEnrollment, "2026-12-01", "Postnatal", "olderVisit")]);
        await insertChildVisit(events, childVisit(childEnrollment, "2026-12-16", "Postnatal", "mumVisit"));
        expect(events.rows).toHaveLength(2);
    });
});

describe("showsFollowUpStage", () => {
    it("shows for TB, DR-TB, Leprosy, ART and HTS visits only", () => {
        expect(showsFollowUpStage("Outpatient,ART")).toBe(true);
        expect(showsFollowUpStage("Outpatient")).toBe(false);
        expect(showsFollowUpStage(undefined)).toBe(false);
    });
});
