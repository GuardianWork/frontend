const base = { effectiveStatus: null, applicability: "UNVERIFIED" };
export const laws = [
  {
    ...base,
    id: "doc:10427",
    title: "Bộ luật Lao động 1994",
    number: "Không số",
    validFrom: "1995-01-01",
    validTo: "2013-05-01",
  },
  {
    ...base,
    id: "doc:27615",
    title: "Bộ luật Lao động 2012",
    number: "10/2012/QH13",
    validFrom: "2013-05-01",
    validTo: "2021-01-01",
  },
  {
    ...base,
    id: "doc:139264",
    title: "Bộ luật Lao động 2019",
    number: "45/2019/QH14",
    validFrom: "2021-01-01",
    validTo: null,
  },
];
export const historical = {
  index: 0,
  document: laws[0],
  nodeId: "doc:10427:art:163",
  label: "Điều 163",
  quote: "Đoạn trích lịch sử về hội đồng hoà giải.",
  purpose: "HISTORICAL_ONLY",
};
