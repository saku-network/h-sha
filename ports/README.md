# Local game ports

Put each local web port in its own folder under `ports/`, then add an entry to
`assets/json/ports-manifest.json`. Paths are relative to the `ports/` folder.

```json
[
  {
    "name": "Example Game",
    "url": "example/index.html",
    "image": "example/cover.jpg"
  }
]
```

The `image` field is optional. The Steam game library reads this manifest from
the **My Ports** source.
