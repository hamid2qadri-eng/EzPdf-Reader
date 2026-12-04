package com.ezwebsol.pdfreader

import android.content.Context
import android.util.AttributeSet
import android.view.GestureDetector
import android.view.MotionEvent
import android.view.ScaleGestureDetector
import android.view.View
import android.widget.FrameLayout
import androidx.recyclerview.widget.RecyclerView
import kotlin.math.abs

/**
 * Container wrapping a vertical RecyclerView to provide pinch-to-zoom,
 * double-tap zoom, and smooth pan gestures when zoomed in.
 */
class ZoomablePdfContainer @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null,
    defStyleAttr: Int = 0
) : FrameLayout(context, attrs, defStyleAttr) {

    companion object {
        const val MIN_SCALE = 1.0f
        const val MAX_SCALE = 4.0f
        private const val DOUBLE_TAP_SCALE = 2.25f
        private const val ZOOM_STEP = 0.4f
    }

    var currentScale: Float = MIN_SCALE
        private set
    var panX: Float = 0f
        private set
    var panY: Float = 0f
        private set

    var onZoomChanged: ((Float) -> Unit)? = null

    private var lastTouchX = 0f
    private var lastTouchY = 0f
    private var isDragging = false

    private val scaleDetector = ScaleGestureDetector(
        context,
        object : ScaleGestureDetector.SimpleOnScaleGestureListener() {
            override fun onScale(detector: ScaleGestureDetector): Boolean {
                val targetScale = (currentScale * detector.scaleFactor)
                    .coerceIn(MIN_SCALE, MAX_SCALE)
                applyZoom(targetScale, detector.focusX, detector.focusY)
                return true
            }
        }
    )

    private val gestureDetector = GestureDetector(
        context,
        object : GestureDetector.SimpleOnGestureListener() {
            override fun onDoubleTap(e: MotionEvent): Boolean {
                val targetScale = if (currentScale > 1.2f) MIN_SCALE else DOUBLE_TAP_SCALE
                applyZoom(targetScale, e.x, e.y)
                return true
            }
        }
    )

    private fun targetChild(): View? = if (childCount > 0) getChildAt(0) else null

    fun zoomIn() {
        val next = (currentScale + ZOOM_STEP).coerceIn(MIN_SCALE, MAX_SCALE)
        applyZoom(next, width / 2f, height / 2f)
    }

    fun zoomOut() {
        val next = (currentScale - ZOOM_STEP).coerceIn(MIN_SCALE, MAX_SCALE)
        applyZoom(next, width / 2f, height / 2f)
    }

    fun resetZoom() {
        currentScale = MIN_SCALE
        panX = 0f
        panY = 0f
        updateChildTransform()
        onZoomChanged?.invoke(currentScale)
    }

    fun restoreState(scale: Float, savedPanX: Float, savedPanY: Float) {
        currentScale = scale.coerceIn(MIN_SCALE, MAX_SCALE)
        panX = savedPanX
        panY = savedPanY
        post {
            clampPan()
            updateChildTransform()
            onZoomChanged?.invoke(currentScale)
        }
    }

    private fun applyZoom(newScale: Float, focusX: Float, focusY: Float) {
        val clampedScale = newScale.coerceIn(MIN_SCALE, MAX_SCALE)
        if (clampedScale == currentScale) return

        val oldScale = currentScale
        val contentX = (focusX - panX) / oldScale
        val contentY = (focusY - panY) / oldScale

        currentScale = clampedScale
        if (currentScale <= MIN_SCALE + 0.01f) {
            currentScale = MIN_SCALE
            panX = 0f
            panY = 0f
        } else {
            panX = focusX - contentX * currentScale
            panY = focusY - contentY * currentScale
            clampPan()
        }

        updateChildTransform()
        onZoomChanged?.invoke(currentScale)
    }

    private fun clampPan() {
        val w = width.toFloat()
        val h = height.toFloat()
        if (w <= 0f || h <= 0f) return
        val minPanX = -w * (currentScale - 1f)
        val minPanY = -h * (currentScale - 1f)
        panX = panX.coerceIn(minPanX, 0f)
        panY = panY.coerceIn(minPanY, 0f)
    }

    private fun updateChildTransform() {
        val child = targetChild() ?: return
        child.pivotX = 0f
        child.pivotY = 0f
        child.scaleX = currentScale
        child.scaleY = currentScale
        child.translationX = panX
        child.translationY = panY
    }

    override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
        super.onLayout(changed, left, top, right, bottom)
        clampPan()
        updateChildTransform()
    }

    override fun onInterceptTouchEvent(ev: MotionEvent): Boolean {
        scaleDetector.onTouchEvent(ev)
        gestureDetector.onTouchEvent(ev)

        if (ev.pointerCount > 1 || scaleDetector.isInProgress) {
            isDragging = false
            return true
        }

        if (currentScale > MIN_SCALE + 0.01f) {
            when (ev.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    lastTouchX = ev.x
                    lastTouchY = ev.y
                    isDragging = true
                }
                MotionEvent.ACTION_MOVE -> {
                    if (abs(ev.x - lastTouchX) > 4f || abs(ev.y - lastTouchY) > 4f) {
                        return true
                    }
                }
                MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                    isDragging = false
                }
            }
            return true
        }

        return super.onInterceptTouchEvent(ev)
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        scaleDetector.onTouchEvent(event)
        gestureDetector.onTouchEvent(event)

        if (scaleDetector.isInProgress || event.pointerCount > 1) {
            isDragging = false
            return true
        }

        if (currentScale > MIN_SCALE + 0.01f) {
            when (event.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    lastTouchX = event.x
                    lastTouchY = event.y
                    isDragging = true
                }
                MotionEvent.ACTION_MOVE -> {
                    if (isDragging) {
                        val dx = event.x - lastTouchX
                        val dy = event.y - lastTouchY
                        lastTouchX = event.x
                        lastTouchY = event.y

                        val w = width.toFloat()
                        val h = height.toFloat()
                        val minPanX = -w * (currentScale - 1f)
                        val minPanY = -h * (currentScale - 1f)

                        panX = (panX + dx).coerceIn(minPanX, 0f)

                        val desiredPanY = panY + dy
                        val clampedPanY = desiredPanY.coerceIn(minPanY, 0f)
                        val overflowY = desiredPanY - clampedPanY
                        panY = clampedPanY

                        updateChildTransform()

                        // Pass excess vertical drag to RecyclerView so user can keep scrolling pages while zoomed
                        if (abs(overflowY) > 0.5f) {
                            (targetChild() as? RecyclerView)?.scrollBy(0, (-overflowY / currentScale).toInt())
                        }
                    }
                }
                MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                    isDragging = false
                }
            }
            return true
        }

        return super.onTouchEvent(event)
    }
}
