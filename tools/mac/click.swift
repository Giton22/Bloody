// Presses a button of the mouse at a place on the screen: swift click.swift X Y [right]
import CoreGraphics
import Foundation

let words = CommandLine.arguments, right = words.count > 3
let place = CGPoint(x: Double(words[1])!, y: Double(words[2])!)
let steps: [CGEventType] = [.mouseMoved, right ? .rightMouseDown : .leftMouseDown, right ? .rightMouseUp : .leftMouseUp]
for step in steps {
  CGEvent(mouseEventSource: nil, mouseType: step, mouseCursorPosition: place, mouseButton: right ? .right : .left)?.post(tap: .cghidEventTap)
  usleep(150_000)
}
