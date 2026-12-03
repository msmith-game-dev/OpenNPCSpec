// Exercises the C# emitted for test/dotnet/harness.npc.json: the catalogue, lookups, references,
// and ScheduleRules — which block applies at every hour, wrapping past midnight, the next change,
// interruptibility — and that the rules allocate nothing. Run by src/unity/dotnet.test.ts; exits
// non-zero on the first failed check and prints which one.

using System;
using System.Collections.Generic;
using OpenNpc.Generated;

internal static class Harness
{
    private static int _checks;

    private static int Main()
    {
        try
        {
            Catalog();
            Services();
            BlockAtEveryHour();
            Wrapping();
            NextChange();
            Interruptible();
            RulesAllocateNothing();
        }
        catch (Exception exception)
        {
            Console.Error.WriteLine("FAIL: " + exception.Message);
            return 1;
        }

        Console.WriteLine("OK " + _checks + " checks");
        return 0;
    }

    private static void Check(bool condition, string what)
    {
        _checks++;
        if (!condition) throw new Exception(what);
    }

    private static void Equal<T>(T expected, T actual, string what)
    {
        Check(EqualityComparer<T>.Default.Equals(expected, actual), what + ": expected " + expected + ", got " + actual);
    }

    private static void Catalog()
    {
        Equal("0.1-draft", NpcCatalog.SpecVersion, "spec version");
        Equal("en", NpcCatalog.Language, "language default");
        Equal(3, NpcCatalog.All.Count, "npc count");
        Equal(LowkeyNpc.Id, NpcCatalog.All[0].Id, "npcs sorted by id");
        Check(ReferenceEquals(PennyNpc.Data, NpcCatalog.Find("penny")), "Find");
        Check(NpcCatalog.Find("nobody") == null && NpcCatalog.Find("a") == null && NpcCatalog.Find("zz") == null, "Find unknown");
        Equal("{\"a\":[1],\"b\":2}", NpcCatalog.Extensions[0].Json, "document extension, canonical");
        Equal(3, NpcCatalog.Places.Count, "place count");
        Equal(NpcPlaces.CounterPlace, NpcCatalog.Places[0].Id, "places sorted");
        Equal(new EntityRef("x-arcanus-anchor", "merchant-house/station"), NpcCatalog.FindPlace("counter").Anchor.Value, "place anchor");
        Check(NpcPlaces.Find("house").Anchor == null, "no anchor");
        Equal("x-light", NpcPlaces.Find("pool").Extensions[0].Key, "place extension");
        var penny = PennyNpc.Data;
        Equal("Merchant", penny.Title, "title");
        Equal(new EntityRef("speaker", "penny"), penny.Speaker.Value, "speaker ref");
        Equal("dialog:penny-everyday", penny.Dialog.Value.ToString(), "dialog ref");
        Equal("x-arcanus-building", penny.Home.Value.Kind, "home ref");
        Check(StatueNpc.Data.Schedule == null && StatueNpc.Data.Services.Count == 0, "an NPC without schedule or services");
        Check(StatueNpc.Data.Speaker == null, "no speaker");
    }

    private static void Services()
    {
        var penny = PennyNpc.Data;
        Equal(2, penny.Services.Count, "service count");
        Equal(PennyNpc.AppraiseService, penny.Services[0].Id, "services sorted");
        var shop = penny.FindService(PennyNpc.ShopService);
        Equal("merchant", shop.Type, "type");
        Equal(NpcPlaces.CounterPlace, shop.Station, "station");
        Equal(2, shop.Provides.Count, "provides");
        Equal(new EntityRef("item", "health-potion"), shop.Provides[0], "provides order");
        Check(penny.FindService("nope") == null, "FindService unknown");
        Equal("x-appraisal", penny.Services[0].Type, "vendor type");
    }

    private static void BlockAtEveryHour()
    {
        var penny = PennyNpc.Data;
        Equal(6, penny.Schedule.Blocks.Count, "block count");
        Equal(6d, penny.Schedule.Blocks[0].From, "blocks sorted by hour");
        Equal(NpcPlaces.HousePlace, penny.Schedule.Fallback, "fallback");
        Expect(penny, 6, NpcActivity.Home, "house");
        Expect(penny, 7.99, NpcActivity.Home, "house");
        Expect(penny, 8, NpcActivity.Work, "counter");
        Expect(penny, 12.49, NpcActivity.Work, "counter");
        Expect(penny, 12.5, NpcActivity.Meeting, "pool");
        Expect(penny, 13, NpcActivity.Work, "counter");
        Expect(penny, 18, NpcActivity.Vendor, "pool");
        Equal("x-arcanus-fishing", ScheduleRules.BlockAt(penny, 19).ActivityName, "vendor activity name");
        Equal("\"willow\"", ScheduleRules.BlockAt(penny, 19).Extensions[0].Json, "block extension, canonical");
        Expect(penny, 23, NpcActivity.Sleep, "house");
        Expect(LowkeyNpc.Data, 3, NpcActivity.Wander, "pool");
        Expect(LowkeyNpc.Data, 23.9, NpcActivity.Wander, "pool");
        Check(ScheduleRules.BlockAt(StatueNpc.Data, 12) == null, "no schedule: no block");
        Check(ScheduleRules.BlockAt((NpcData)null, 12) == null, "null npc");
    }

    private static void Wrapping()
    {
        var penny = PennyNpc.Data;
        Expect(penny, 0, NpcActivity.Sleep, "house");
        Expect(penny, 5.99, NpcActivity.Sleep, "house");
        Expect(penny, 24, NpcActivity.Sleep, "house");
        Expect(penny, 32, NpcActivity.Work, "counter");
        Expect(penny, -1, NpcActivity.Sleep, "house");
        Expect(penny, -16, NpcActivity.Work, "counter");
        Equal(0d, ScheduleRules.Normalize(48), "normalize 48");
        Equal(23d, ScheduleRules.Normalize(-1), "normalize -1");
    }

    private static void NextChange()
    {
        var schedule = PennyNpc.Data.Schedule;
        Equal(2d, ScheduleRules.HoursUntilNextChange(schedule, 6), "6 -> 8");
        Equal(0.5d, ScheduleRules.HoursUntilNextChange(schedule, 12), "12 -> 12.5");
        Equal(7d, ScheduleRules.HoursUntilNextChange(schedule, 23), "23 -> 6 next day");
        Equal(1d, ScheduleRules.HoursUntilNextChange(schedule, 5), "5 -> 6");
        Equal(24d, ScheduleRules.HoursUntilNextChange(LowkeyNpc.Data.Schedule, 10), "one block never changes");
        Equal(24d, ScheduleRules.HoursUntilNextChange(null, 10), "no schedule");
    }

    private static void Interruptible()
    {
        Check(ScheduleRules.IsInterruptible(PennyNpc.Data, 9), "working: interruptible by default");
        Check(!ScheduleRules.IsInterruptible(PennyNpc.Data, 2), "sleeping: not interruptible");
        Check(ScheduleRules.IsInterruptible(StatueNpc.Data, 2), "no schedule: interruptible");
    }

    private static void RulesAllocateNothing()
    {
        var penny = PennyNpc.Data;
        for (var i = 0; i < 100; i++) ScheduleRules.BlockAt(penny, i * 0.37);
        var before = GC.GetAllocatedBytesForCurrentThread();
        var total = 0d;
        for (var i = 0; i < 10000; i++)
        {
            total += ScheduleRules.BlockAt(penny, i * 0.37).From;
            total += ScheduleRules.HoursUntilNextChange(penny.Schedule, i * 0.37);
            if (ScheduleRules.IsInterruptible(penny, i)) total += 1;
            if (NpcCatalog.Find("penny") == null || NpcPlaces.Find("pool") == null) total = -1;
        }
        Equal(0L, GC.GetAllocatedBytesForCurrentThread() - before, "bytes allocated by 10000 lookups");
        Check(total > 0, "rules ran");
    }

    private static void Expect(NpcData npc, double hour, NpcActivity activity, string place)
    {
        var block = ScheduleRules.BlockAt(npc, hour);
        Equal(activity, block.Activity, npc.Id + " activity at " + hour);
        Equal(place, block.Place, npc.Id + " place at " + hour);
    }
}
