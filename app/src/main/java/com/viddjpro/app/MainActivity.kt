package com.viddjpro.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.ui.graphics.Color
import com.viddjpro.app.ui.DjHomeScreen

class MainActivity : ComponentActivity() {
    @Suppress("DEPRECATION")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        requestedOrientation = android.content.pm.ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE
        window.decorView.systemUiVisibility = 5894 or 1024 or 512
        setContent {
            MaterialTheme(
                colorScheme = darkColorScheme(
                    primary = Color(0xFFFF8A26),
                    background = Color(0xFF080A0F),
                    surface = Color(0xFF151923),
                    onBackground = Color(0xFFF2F4F8),
                    onSurface = Color(0xFFF2F4F8)
                )
            ) { DjHomeScreen() }
        }
    }
}
