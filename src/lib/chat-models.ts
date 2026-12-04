export const chatModels = [
  {
    id: "zai-glm-5-3-flash",
    label: "GLM 5.3 Flash",
    input: ["text", "image", "document"],
    efforts: ["low", "high", "max"],
  },
  {
    id: "mistral-large-4-0",
    label: "Mistral Large 4",
    input: ["text", "image", "document"],
    efforts: ["low", "medium", "high"],
  },
  {
    id: "mistral-medium-3-5",
    label: "Mistral Medium 3.5",
    input: ["text", "image", "document"],
    efforts: ["none", "high"],
  },
  {
    id: "zai-glm-5-4",
    label: "GLM 5.4",
    input: ["text", "image"],
    efforts: ["low", "high", "max"],
  },
  {
    id: "deepseek-v4-1-flash-1017",
    label: "DeepSeek V4.1 Flash",
    input: ["text", "image"],
    efforts: ["none", "low", "high", "xhigh", "max"],
  },
] as const;

export type ChatModel = (typeof chatModels)[number];

export const effortLabels = {
  none: "Off",
  low: "Low",
  medium: "Medium",
  high: "High",
  xhigh: "Extra high",
  max: "Maximum",
} satisfies Record<ChatModel["efforts"][number], string>;
