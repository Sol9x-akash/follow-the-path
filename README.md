# Follow The Path - Figma Plugin

A powerful Figma plugin that distributes shapes along a selected path with proper centering and rotation alignment. Supports 10-15+ elements with professional-grade distribution algorithms.

## Features

✨ **Smart Distribution**: Evenly distributes shapes along any path with precise spacing  
🎯 **Perfect Centering**: Centers each shape to the path (not just top-left positioning)  
🔄 **Auto-Rotation**: Optionally rotates shapes to align with the path's tangent  
📐 **Support for 10-15+ Shapes**: Handles large numbers of elements without performance issues  
🎨 **Multiple Shape Types**: Works with circles, rectangles, polygons, stars, frames, components, and more  
⚡ **Real-time Feedback**: Visual indicators show selection status and validation  

## How to Use

1. **Select a Path**: Click on a vector path (line or curve) - it should be a flat VectorNode
2. **Select Shapes**: Hold Shift and select all the shapes you want to distribute along the path
3. **Run Plugin**: Plugins → Development → Follow The Path
4. **Configure Options**: Toggle rotation alignment if desired
5. **Click "Follow Path"**: Your shapes will be distributed along the path!

## Installation

### Development Mode

1. Open Figma Desktop App
2. Go to: **Plugins → Development → Import plugin from manifest...**
3. Select the `manifest.json` file from this directory
4. The plugin is now installed in development mode

### Building from Source

```bash
# Install dependencies
npm install

# Build the plugin
npm run build

# Watch mode for development
npm run watch
```

## Requirements

- Figma Desktop App
- Node.js and npm (for building from source)

## Tips & Tricks

- **Path Selection**: Make sure your path is a simple vector (not grouped or compound)
- **Shape Order**: Shapes will be distributed in the order they appear in the selection
- **Rotation Toggle**: Disable rotation if you want shapes to maintain their original orientation
- **Complex Paths**: The plugin automatically subdivides paths for accurate distribution
- **Large Batches**: Tested with 15+ shapes - handles them smoothly!

## Known Limitations

- Only supports simple vector paths (VectorNode type)
- Grouped paths need to be ungrouped first
- Boolean operations on paths are not supported (flatten them first)

## Technical Details

**Path Analysis Algorithm**:
- Extracts vector network data from Figma's VectorNode
- Subdivides segments for accurate curve handling
- Calculates cumulative arc length for even spacing
- Computes tangent angles using derivative approximation

**Distribution Method**:
- Even spacing based on total path length
- Shapes centered perpendicular to path direction
- Optional rotation alignment with smooth interpolation
- Preserves original shape properties and hierarchy

## Support

For issues, feature requests, or questions, please open an issue in the repository.

## License

MIT License - Feel free to use and modify as needed!
