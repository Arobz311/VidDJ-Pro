package com.viddjpro.app.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private val Bg = Color(0xFF080A0F)
private val Panel = Color(0xFF151923)
private val Orange = Color(0xFFFF8A26)
private val Muted = Color(0xFF9199A8)

@Composable
fun DjHomeScreen() {
    var query by remember { mutableStateOf("") }
    var crossfader by remember { mutableFloatStateOf(0f) }
    var deckAPlaying by remember { mutableStateOf(false) }
    var deckBPlaying by remember { mutableStateOf(false) }

    Surface(Modifier.fillMaxSize(), color = Bg) {
        Column(Modifier.fillMaxSize().padding(12.dp)) {
            Row(
                Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("VID", color = Color.White, fontSize = 22.sp, fontWeight = FontWeight.Black)
                    Text("DJ PRO", color = Orange, fontSize = 22.sp, fontWeight = FontWeight.Black)
                    Spacer(Modifier.width(12.dp))
                    Text("ANDROID DJ CONSOLE", color = Muted, fontSize = 9.sp, letterSpacing = 1.sp)
                }
                Text("YOUTUBE · OFFICIAL PLAYER INTEGRATION PENDING", color = Orange, fontSize = 9.sp)
            }
            Spacer(Modifier.height(10.dp))
            Row(Modifier.weight(1f), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                DeckPanel("DECK A", "A", deckAPlaying, { deckAPlaying = !deckAPlaying }, Modifier.weight(1f))
                MixerPanel(crossfader, { crossfader = it }, Modifier.width(176.dp))
                DeckPanel("DECK B", "B", deckBPlaying, { deckBPlaying = !deckBPlaying }, Modifier.weight(1f))
            }
            Spacer(Modifier.height(8.dp))
            Row(verticalAlignment = Alignment.CenterVertically) {
                OutlinedTextField(
                    value = query,
                    onValueChange = { query = it },
                    modifier = Modifier.weight(1f).height(54.dp),
                    singleLine = true,
                    placeholder = { Text("Search YouTube videos…", color = Muted, fontSize = 12.sp) },
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = Orange,
                        unfocusedBorderColor = Color(0xFF303746)
                    )
                )
                Spacer(Modifier.width(8.dp))
                Button(
                    onClick = { /* Connect documented YouTube Data API search here. */ },
                    colors = ButtonDefaults.buttonColors(containerColor = Orange),
                    modifier = Modifier.height(48.dp)
                ) {
                    Text("SEARCH", color = Color.Black, fontWeight = FontWeight.Bold)
                }
            }
        }
    }
}

@Composable
private fun DeckPanel(
    title: String,
    deck: String,
    playing: Boolean,
    onPlay: () -> Unit,
    modifier: Modifier = Modifier
) {
    Column(
        modifier.background(Panel, RoundedCornerShape(16.dp)).padding(12.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Text(title, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 13.sp)
            Text("BPM --  ·  KEY --", color = Muted, fontSize = 10.sp)
        }
        Spacer(Modifier.height(8.dp))
        Box(
            Modifier.fillMaxWidth().height(40.dp).background(Color(0xFF0B1019), RoundedCornerShape(8.dp)),
            contentAlignment = Alignment.Center
        ) {
            Text("VIDEO PLAYER SLOT", color = Muted, fontSize = 10.sp, letterSpacing = 1.sp)
        }
        Spacer(Modifier.height(8.dp))
        Box(Modifier.weight(1f).fillMaxWidth(), contentAlignment = Alignment.Center) {
            Box(Modifier.size(112.dp).background(Color(0xFF0B0E14), CircleShape), contentAlignment = Alignment.Center) {
                Box(Modifier.size(82.dp).background(Color(0xFF252C38), CircleShape))
                Box(Modifier.size(12.dp).background(Orange, CircleShape))
                Text(deck, color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.Black)
            }
        }
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            OutlinedButton(
                onClick = {},
                modifier = Modifier.weight(1f).height(38.dp),
                contentPadding = PaddingValues(0.dp)
            ) { Text("CUE", color = Color.White, fontSize = 10.sp) }
            Button(
                onClick = onPlay,
                modifier = Modifier.weight(1.2f).height(38.dp),
                colors = ButtonDefaults.buttonColors(containerColor = Orange),
                contentPadding = PaddingValues(0.dp)
            ) { Text(if (playing) "PAUSE" else "PLAY", color = Color.Black, fontWeight = FontWeight.Bold, fontSize = 11.sp) }
            OutlinedButton(
                onClick = {},
                modifier = Modifier.weight(1f).height(38.dp),
                contentPadding = PaddingValues(0.dp)
            ) { Text("SYNC", color = Color.White, fontSize = 10.sp) }
        }
        Spacer(Modifier.height(6.dp))
        Text("PITCH  --     LOOP  --", color = Muted, fontSize = 9.sp)
    }
}

@Composable
private fun MixerPanel(
    crossfader: Float,
    onCrossfader: (Float) -> Unit,
    modifier: Modifier = Modifier
) {
    Column(
        modifier.fillMaxHeight().background(Color(0xFF10151E), RoundedCornerShape(16.dp)).padding(10.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text("MIXER", color = Orange, fontWeight = FontWeight.Black, fontSize = 12.sp)
        Spacer(Modifier.height(12.dp))
        Text("MASTER", color = Muted, fontSize = 9.sp)
        Slider(value = 0.8f, onValueChange = {}, modifier = Modifier.height(28.dp))
        Text("3-BAND EQ · UI PREVIEW", color = Muted, fontSize = 9.sp)
        listOf("HIGH", "MID", "LOW").forEach { label ->
            Text(label, color = Color.White, fontSize = 9.sp)
            Slider(value = 0.5f, onValueChange = {}, modifier = Modifier.height(25.dp))
        }
        Spacer(Modifier.weight(1f))
        Text("CROSSFADER · VISUAL ONLY", color = Muted, fontSize = 9.sp)
        Slider(value = crossfader, onValueChange = onCrossfader)
        Text("A                         B", color = Muted, fontSize = 9.sp)
    }
}
