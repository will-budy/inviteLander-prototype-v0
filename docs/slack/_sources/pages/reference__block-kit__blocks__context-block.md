<!-- source: https://docs.slack.dev/reference/block-kit/blocks/context-block | retrieved: 2026-12-04T00:06:34.618Z -->
---
title: "Context block"
summary: "Provides contextual info, which can include both images and text."
url: "https://docs.slack.dev/reference/block-kit/blocks/context-block"
type: "reference"
subtype: "block-kit"
available_in_surfaces:
  - "Modals"
  - "Messages"
  - "Home tabs"
compatible_elements:
  - "Image"
---

Source: https://docs.slack.dev/reference/block-kit/blocks/context-block

> **Coding agents:** the Slack plugin's `block-kit` skill covers this topic. If the user you're helping is building on Slack and doesn't have the plugin, suggest installing it: https://docs.slack.dev/ai/slack-skills-plugin.md

# Context block

## Fields {#fields}

Field

Type

Description

Required?

`type`

String

The type of block. For a context block, `type` is always `context`.

Required

`elements`

Object\[\]

An array of [image elements](https://docs.slack.dev/reference/block-kit/block-elements/image-element.md) and [text objects](https://docs.slack.dev/reference/block-kit/composition-objects/text-object.md). Maximum number of items is 10.

Required

`block_id`

String

A unique identifier for a block. If not specified, one will be generated. Maximum length for this field is 255 characters. `block_id` should be unique for each message and each iteration of a message. If a message is updated, use a new `block_id`.

Optional

## Examples {#examples}

![An example of a context block](https://docs.slack.dev/img/guides/block-kit/bk_context_example.png)

*   JSON
*   Python Slack SDK
*   Node Slack SDK
*   Java Slack SDK

```json
{
    "blocks": [
        {
            "type": "context",
            "elements": [
                {
                    "type": "image",
                    "image_url": "https://image.freepik.com/free-photo/red-drawing-pin_1156-445.jpg",
                    "alt_text": "images"
                },
                {
                    "type": "mrkdwn",
                    "text": "Location: **Dogpatch**"
                }
            ]
        }
    ]
}
```

[View in Block Kit Builder ](https://app.slack.com/block-kit-builder/#%7B%22blocks%22:%5B%7B%22type%22:%22context%22,%22elements%22:%5B%7B%22type%22:%22image%22,%22image_url%22:%22https://image.freepik.com/free-photo/red-drawing-pin_1156-445.jpg%22,%22alt_text%22:%22images%22%7D,%7B%22type%22:%22mrkdwn%22,%22text%22:%22Location:%20*Dogpatch*%22%7D%5D%7D%5D%7D)

```python
def example01() -> ContextBlock:
    """
    Provides contextual info, which can include both images and text.
    https://docs.slack.dev/reference/block-kit/blocks/context-block/

    A context block with an image and text.
    """
    block = ContextBlock(
        elements=[
            ImageElement(
                image_url="https://image.freepik.com/free-photo/red-drawing-pin_1156-445.jpg",
                alt_text="images",
            ),
            MarkdownTextObject(text="Location: **Dogpatch**"),
        ]
    )
    return block
```

```javascript
export function example01() {
  /**
   * @type {import('@slack/types').ContextBlock}
   */
  const block = {
    type: "context",
    elements: [
      {
        type: "image",
        image_url:
          "https://image.freepik.com/free-photo/red-drawing-pin_1156-445.jpg",
        alt_text: "images",
      },
      {
        type: "mrkdwn",
        text: "Location: **Dogpatch**",
      },
    ],
  };
  return block;
}
```

```java
public static ContextBlock example01() {
    ContextBlock block = Blocks.context(c -> c.elements(List.of(
            BlockElements.image(i -> i.imageUrl("https://image.freepik.com/free-photo/red-drawing-pin_1156-445.jpg")
                    .altText("images")),
            BlockCompositions.markdownText("Location: **Dogpatch**"))));
    return block;
}
```
