// Follow The Path - Figma Plugin
// Distributes shapes along a selected path with proper centering and rotation alignment

console.log('Follow The Path: Plugin loaded');

// --- Interfaces & Types ---

interface Point {
    x: number;
    y: number;
}

interface PathPoint extends Point {
    tangentAngle: number; // Angle of the path tangent at this point (in radians)
    distance: number; // Cumulative distance along the path
}

interface DistributionOptions {
    rotateToPath: boolean; // Whether to rotate shapes to align with path tangent
    spacingMode: 'equal' | 'custom'; // Distribution method
    customSpacing?: number; // Custom spacing value if using custom mode
}

// --- Path Analysis Functions ---

/**
 * Calculates the bounding box of path points in local space
 */
function getPathBounds(points: Point[]): { minX: number; minY: number; maxX: number; maxY: number; width: number; height: number } {
    if (points.length === 0) {
        return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 };
    }

    let minX = points[0].x;
    let minY = points[0].y;
    let maxX = points[0].x;
    let maxY = points[0].y;

    for (const point of points) {
        minX = Math.min(minX, point.x);
        minY = Math.min(minY, point.y);
        maxX = Math.max(maxX, point.x);
        maxY = Math.max(maxY, point.y);
    }

    return {
        minX,
        minY,
        maxX,
        maxY,
        width: maxX - minX,
        height: maxY - minY
    };
}

/**
 * Extracts vector network data from a VectorNode and converts to simplified path points
 */
/**
 * Extracts vector network data and samples Bezier curves into points
 */
function extractPathFromVector(vectorNode: VectorNode): Point[] {
    const network = vectorNode.vectorNetwork;
    const vertices = network.vertices;
    const segments = network.segments;

    if (!vertices || vertices.length === 0 || !segments || segments.length === 0) {
        throw new Error('Invalid path: No vertices or segments found');
    }

    // Sample all segments into a detailed point array
    const allPoints: Point[] = [];

    for (const segment of segments) {
        const p0 = vertices[segment.start];
        const p1 = vertices[segment.end];

        // Check if this is a Bezier curve (has tangent handles)
        if (segment.tangentStart && segment.tangentEnd) {
            // Cubic Bezier curve
            // Control points are: start vertex + tangentStart, end vertex + tangentEnd
            const cp1 = {
                x: p0.x + segment.tangentStart.x,
                y: p0.y + segment.tangentStart.y
            };
            const cp2 = {
                x: p1.x + segment.tangentEnd.x,
                y: p1.y + segment.tangentEnd.y
            };

            // Sample the Bezier curve into many points (50 samples per curve for smoothness)
            const samples = 50;
            for (let i = 0; i < samples; i++) {
                const t = i / samples;
                const point = sampleCubicBezier(p0, cp1, cp2, p1, t);
                allPoints.push(point);
            }
        } else {
            // Straight line segment - just add the start point
            allPoints.push(p0);
        }
    }

    // Add the final point (close the path)
    if (segments.length > 0) {
        const lastSegment = segments[segments.length - 1];
        allPoints.push(vertices[lastSegment.end]);
    }

    return allPoints;
}

/**
 * Samples a cubic Bezier curve at parameter t (0 to 1)
 * Formula: P(t) = (1-t)³*P0 + 3(1-t)²*t*P1 + 3(1-t)*t²*P2 + t³*P3
 */
function sampleCubicBezier(p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point {
    const t2 = t * t;
    const t3 = t2 * t;
    const mt = 1 - t;
    const mt2 = mt * mt;
    const mt3 = mt2 * mt;

    return {
        x: mt3 * p0.x + 3 * mt2 * t * p1.x + 3 * mt * t2 * p2.x + t3 * p3.x,
        y: mt3 * p0.y + 3 * mt2 * t * p1.y + 3 * mt * t2 * p2.y + t3 * p3.y
    };
}

/**
 * Calculates the distance between two points
 */
function distance(p1: Point, p2: Point): number {
    return Math.sqrt(Math.pow(p2.x - p1.x, 2) + Math.pow(p2.y - p1.y, 2));
}

/**
 * Calculates the angle of the line from p1 to p2
 */
function angleFromPoints(p1: Point, p2: Point): number {
    return Math.atan2(p2.y - p1.y, p2.x - p1.x);
}

/**
 * Generates path points with tangent angles
 * Supports both equal spacing and custom spacing modes
 */
function generatePathPoints(
    pathPoints: Point[],
    count: number,
    spacingMode: 'equal' | 'custom' = 'equal',
    customSpacing?: number
): PathPoint[] {
    // pathPoints are already densely sampled from Bezier curves
    // Calculate cumulative distances
    const cumulativeDistances: number[] = [0];
    for (let i = 1; i < pathPoints.length; i++) {
        const dist = distance(pathPoints[i - 1], pathPoints[i]);
        cumulativeDistances.push(cumulativeDistances[i - 1] + dist);
    }

    const totalLength = cumulativeDistances[cumulativeDistances.length - 1];

    const result: PathPoint[] = [];

    // Handle custom spacing mode
    if (spacingMode === 'custom' && customSpacing) {
        let currentDistance = 0;
        let shapeIndex = 0;

        while (currentDistance < totalLength && shapeIndex < count) {
            // Find segment containing this distance
            let segmentIndex = 0;
            for (let j = 0; j < cumulativeDistances.length - 1; j++) {
                if (currentDistance >= cumulativeDistances[j] && currentDistance <= cumulativeDistances[j + 1]) {
                    segmentIndex = j;
                    break;
                }
            }

            // Interpolate position within the segment
            const segmentStart = pathPoints[segmentIndex];
            const segmentEnd = pathPoints[segmentIndex + 1];
            const segmentLength = distance(segmentStart, segmentEnd);
            const distanceIntoSegment = currentDistance - cumulativeDistances[segmentIndex];
            const t = segmentLength > 0 ? distanceIntoSegment / segmentLength : 0;

            const x = segmentStart.x + (segmentEnd.x - segmentStart.x) * t;
            const y = segmentStart.y + (segmentEnd.y - segmentStart.y) * t;

            // Calculate tangent angle
            const lookAhead = Math.min(5, pathPoints.length - 1 - segmentIndex);
            const lookBehind = Math.min(5, segmentIndex);
            const pointBefore = pathPoints[Math.max(0, segmentIndex - lookBehind)];
            const pointAfter = pathPoints[Math.min(pathPoints.length - 1, segmentIndex + lookAhead)];
            const tangentAngle = angleFromPoints(pointBefore, pointAfter);

            result.push({ x, y, tangentAngle, distance: currentDistance });

            shapeIndex++;
            currentDistance += customSpacing;
        }
        return result;
    }

    // Equal spacing mode (default)
    const spacing = totalLength / count; // Divide by count for truly equal spacing

    for (let i = 0; i < count; i++) {
        const targetDistance = spacing * i;

        // Find the segment containing this distance
        let segmentIndex = 0;
        for (let j = 0; j < cumulativeDistances.length - 1; j++) {
            if (
                targetDistance >= cumulativeDistances[j] &&
                targetDistance <= cumulativeDistances[j + 1]
            ) {
                segmentIndex = j;
                break;
            }
        }

        // Interpolate position within the segment
        const segmentStart = pathPoints[segmentIndex];
        const segmentEnd = pathPoints[segmentIndex + 1];
        const segmentLength = distance(segmentStart, segmentEnd);
        const distanceIntoSegment = targetDistance - cumulativeDistances[segmentIndex];
        const t = segmentLength > 0 ? distanceIntoSegment / segmentLength : 0;

        const x = segmentStart.x + (segmentEnd.x - segmentStart.x) * t;
        const y = segmentStart.y + (segmentEnd.y - segmentStart.y) * t;

        // Calculate tangent angle at this point
        // Use a wider window (looking ahead/behind by several points) for more stable angle
        const lookAhead = Math.min(5, pathPoints.length - 1 - segmentIndex);
        const lookBehind = Math.min(5, segmentIndex);

        const pointBefore = pathPoints[Math.max(0, segmentIndex - lookBehind)];
        const pointAfter = pathPoints[Math.min(pathPoints.length - 1, segmentIndex + lookAhead)];

        const tangentAngle = angleFromPoints(pointBefore, pointAfter);

        result.push({
            x,
            y,
            tangentAngle,
            distance: targetDistance,
        });
    }

    return result;
}

// --- Shape Distribution Functions ---

/**
 * Gets the center point of a node's bounding box
 */
function getNodeCenter(node: SceneNode): Point {
    return {
        x: node.x + node.width / 2,
        y: node.y + node.height / 2,
    };
}

/**
 * Distributes shapes along the path
 */
async function distributeShapesAlongPath(
    pathNode: VectorNode,
    shapes: SceneNode[],
    options: DistributionOptions
) {
    try {
        // Extract path points from vector (includes Bezier curve sampling)
        const pathPoints = extractPathFromVector(pathNode);

        if (pathPoints.length < 2) {
            throw new Error('Path must have at least 2 points');
        }

        // Generate distribution points along the path
        const distributionPoints = generatePathPoints(
            pathPoints,
            shapes.length,
            options.spacingMode,
            options.customSpacing
        );

        // Distribute each shape
        for (let i = 0; i < shapes.length; i++) {
            const shape = shapes[i];
            const pathPoint = distributionPoints[i];

            // Transform the path point from vector local space to canvas space
            // The path point coordinates are relative to the vector node's origin (top-left of its bounding box)
            const canvasX = pathNode.x + pathPoint.x;
            const canvasY = pathNode.y + pathPoint.y;

            console.log(`\n=== Shape ${i} ===`);
            console.log(`Target canvas position: (${canvasX}, ${canvasY})`);
            console.log(`Rotation enabled: ${options.rotateToPath}`);

            // Get original dimensions (these don't change with rotation)
            const originalWidth = shape.width;
            const originalHeight = shape.height;
            console.log(`Original dimensions: ${originalWidth} x ${originalHeight}`);

            // Reset any existing rotation/transform first
            if ('rotation' in shape) {
                shape.rotation = 0;
            }

            // Apply rotation if enabled - use relativeTransform to rotate around center
            if (options.rotateToPath && 'relativeTransform' in shape) {
                const angle = pathPoint.tangentAngle;
                const centerX = originalWidth / 2;
                const centerY = originalHeight / 2;

                // Rotation matrix components
                const cos = Math.cos(angle);
                const sin = Math.sin(angle);

                // Transform matrix that rotates around center and positions at target
                const transform: Transform = [
                    [cos, -sin, canvasX - centerX * cos + centerY * sin],
                    [sin, cos, canvasY - centerX * sin - centerY * cos]
                ];

                shape.relativeTransform = transform;
            } else {
                // No rotation - simply center the shape at the path point
                shape.x = canvasX - originalWidth / 2;
                shape.y = canvasY - originalHeight / 2;
            }
        }

        return {
            success: true,
            count: shapes.length,
            pathLength: distributionPoints.length > 0
                ? distributionPoints[distributionPoints.length - 1].distance
                : 0,
        };
    } catch (error) {
        throw error;
    }
}

// --- Validation Functions ---

/**
 * Validates the user's selection and extracts path + shapes
 */
function validateSelection(selection: readonly SceneNode[]): {
    path: VectorNode | null;
    shapes: SceneNode[];
    error?: string;
} {
    if (selection.length === 0) {
        return {
            path: null,
            shapes: [],
            error: 'Please select a path and at least one shape',
        };
    }

    let path: VectorNode | null = null;
    const shapes: SceneNode[] = [];

    for (const node of selection) {
        if (node.type === 'VECTOR') {
            if (path !== null) {
                return {
                    path: null,
                    shapes: [],
                    error: 'Please select only one path',
                };
            }
            path = node as VectorNode;
        } else if (
            node.type === 'RECTANGLE' ||
            node.type === 'ELLIPSE' ||
            node.type === 'POLYGON' ||
            node.type === 'STAR' ||
            node.type === 'FRAME' ||
            node.type === 'COMPONENT' ||
            node.type === 'INSTANCE' ||
            node.type === 'GROUP'
        ) {
            shapes.push(node);
        }
    }

    if (path === null) {
        return {
            path: null,
            shapes: [],
            error: 'Please select a path (vector node)',
        };
    }

    if (shapes.length === 0) {
        return {
            path: null,
            shapes: [],
            error: 'Please select at least one shape to distribute along the path',
        };
    }

    return { path, shapes };
}

// --- Plugin Initialization ---

figma.showUI(__html__, { width: 340, height: 460 });

// Send initial selection state to UI
const initialValidation = validateSelection(figma.currentPage.selection);
figma.ui.postMessage({
    type: 'SELECTION_UPDATE',
    hasPath: initialValidation.path !== null,
    shapeCount: initialValidation.shapes.length,
    error: initialValidation.error,
});

// --- Event Handlers ---

// Listen for selection changes
figma.on('selectionchange', () => {
    const validation = validateSelection(figma.currentPage.selection);
    figma.ui.postMessage({
        type: 'SELECTION_UPDATE',
        hasPath: validation.path !== null,
        shapeCount: validation.shapes.length,
        error: validation.error,
    });
});

// Listen for UI messages
figma.ui.onmessage = async (msg) => {
    try {
        if (msg.type === 'FOLLOW_PATH') {
            const validation = validateSelection(figma.currentPage.selection);

            if (validation.error || !validation.path) {
                figma.notify(validation.error || 'Invalid selection', { error: true });
                figma.ui.postMessage({
                    type: 'FOLLOW_PATH_COMPLETE',
                    success: false,
                    error: validation.error,
                });
                return;
            }

            const options: DistributionOptions = {
                rotateToPath: msg.rotateToPath ?? true,
                spacingMode: (msg.spacingMode ?? 'equal') as 'equal' | 'custom',
                customSpacing: msg.customSpacing,
            };

            const result = await distributeShapesAlongPath(
                validation.path,
                validation.shapes,
                options
            );

            figma.notify(
                `✓ Distributed ${result.count} shape${result.count > 1 ? 's' : ''} along path`
            );

            figma.ui.postMessage({
                type: 'FOLLOW_PATH_COMPLETE',
                success: true,
                count: result.count,
            });
        } else if (msg.type === 'CLOSE') {
            figma.closePlugin();
        }
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
        console.error('Plugin Error:', error);
        figma.notify(errorMessage, { error: true });
        figma.ui.postMessage({
            type: 'FOLLOW_PATH_COMPLETE',
            success: false,
            error: errorMessage,
        });
    }
};
