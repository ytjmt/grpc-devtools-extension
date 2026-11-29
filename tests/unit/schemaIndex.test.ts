import { readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";
import { decodeCall } from "../../extension/src/core/decode";
import { loadDescriptorSet, SchemaIndex, type IndexedSchema } from "../../extension/src/core/schema";
import { frame, greetRes, raw } from "../fixtures/builders";

describe("SchemaIndex.resolve", () => {
  const loaded = loadDescriptorSet(readFileSync(new URL("../../example/descriptor.binpb", import.meta.url)));
  const schema = (name: string): IndexedSchema => ({ id: name, name, loaded });
  const URL_ = "http://localhost:8080/demo.v1.DemoService/Greet";

  it("uses the first schema that defines the service and reports the rest", () => {
    const index = new SchemaIndex([schema("a"), schema("b")]);
    expect(index.resolve("demo.v1.DemoService", "Greet")).toMatchObject({
      schema: { name: "a" },
      shadowed: ["b"],
    });
  });

  it("flows into the decoded call", () => {
    const ambiguous = decodeCall(
      raw({ url: URL_, contentType: "application/grpc-web+proto", resBody: frame(0, greetRes) }),
      new SchemaIndex([schema("a"), schema("b")]),
    );
    expect(ambiguous).toMatchObject({ schemaName: "a" });
    expect(ambiguous.warnings).toEqual([
      { key: "warn.schemaShadowed", params: { service: "demo.v1.DemoService", used: "a", others: "b" } },
    ]);
  });
});
