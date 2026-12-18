//namespace scope
(function( PaneManager, $, undefined ){
		
var PM = PaneManager;

PM.option_show_popup_refs = false;
PM.option_drag_anywhere = false;

/////////////////////////////////////////////////////////////
// refs: internal anchor-like references
/////////////////////////////////////////////////////////////

//ref must be a string that explains how to render this pane (eg: object id)
PM.refLink = function(ref, text) {
	var reftag =  '<input value="'+ref+'" type="hidden" />';
	return '<a class="ref" style="cursor:pointer;">'+reftag+text+'</a>';
}

//must be implemented externally, should return html.
PM.renderPane = function(ref) { throw('PaneManager.renderPane not implemented'); }





//returns open panes that match ref
PM.getOpenPanes = function(ref) {
	var $panes = $('div.overlay.popup');
	if (!ref) return $panes;
	
	return $panes.has('input.refhere[value="'+ref+'"]');
}

//reveals and highlights existing pane
$.fn.focusAndHighlight = function() {
	return $(this).show().trigger('mousedown').effect('bounce', {duration: 125, distance: 12, times: 2});	
}

//implements ref anchor functionality. call once on new pane
$.fn.attachRefClickEvents = function() {
	this.each(function() {
		$(this).on('click', 'a.ref', function(e) {
			var ref = $(this).find('input').val();
			
			//find pane for this ref
			if (PM.getOpenPanes(ref).focusAndHighlight().length)
				return false;
			
			//get position of mouseover pane
			var $mouseover = $('#floating-overlay-child:visible');
			var position = null;
			if ($mouseover.length) {
				position = $mouseover.offset();
				//position.right = position.left + $mouseover.outerWidth();
				//position.left = null;
			}	
			
			//hide mouseover pane
			$('#floating-overlay-child:visible').hide();
			
			//create new popup
			PM.openPane(ref, position);
			
			e.preventDefault();
			return false;
		});
	});
	return this;
}
//implements ref preview on mouseover. call once on new pane
$.fn.attachRefMouseEvents = function() {
	this.each(function() {
		var $pane = $(this);
	
		//mouseover
		$pane.on('mouseenter', 'a.ref', function(evt) { 
			var ref = $(this).find('input').val();
			
			//find pane for this ref
			if (PM.getOpenPanes(ref).focusAndHighlight().length)
				return;
			
			//render in the spare floating overlay
			var $fchild = $('#floating-overlay-child').empty().append(PM.renderPane(ref)).stop(true,true).show();
			
			//position alongside this overlay (below > right > left)
			var pos0 =  $pane.offset();
			var pos0_bot = ($pane.find('div.pane-extension').offset() || {}).top;
			// if (pos0_bot && pos0_bot + $fchild.outerHeight() < $(window).outerHeight()) {
			// 	//place below overlay
			// 	$fchild.css({ top: pos0_bot,  left: pos0.left });
			// }	
			// else {  //mouse y
				var pos_top = pos0.top; //align tops
				if (evt.pageY && (pos_top + $fchild.outerHeight()) < evt.pageY)
					pos_top = evt.pageY; //align to mouse if totally above mouse height
				
				var maxpos_top = $(window).outerHeight() - $fchild.outerHeight()
				if (pos_top > maxpos_top)
					pos_top = maxpos_top;
				if (pos_top < 0)
					pos_top = 0;
				
				//try right then left
				var pos_left = pos0.left +$pane.outerWidth() -4; //overlap borders
				if (pos_left + $fchild.outerWidth() > $(window).outerWidth()) {
					pos_left = pos0.left -$fchild.outerWidth() +4;
				}				
				$fchild.css({ top: pos_top, 	left: pos_left });
			// }
			//slides open from top
			$fchild.hide().show("slide", {direction: "up", easing: 'swing', duration: 'fast' });
		});
		
		//mouseleave
		$pane.on('mouseleave', 'a.ref', function(e) {
			//slides up and loses visibility
			$('#floating-overlay-child:visible').hide("drop", {direction: "down", easing: 'swing', duration: 'fast' });
		});
		
		$pane.on('mouseup', '.select-text-button', function(e) {
			PM.toText($pane);
		});
	});	
	return this;
}

PM.closePopups = function() {
	$('#floating-overlay-child:visible').hide();
}



var _callbacks = [];
function triggerCallbacks() {
	for (var i=0, fn; fn=_callbacks[i]; i++)
		fn();
}

//call after changing panes from outside
PM.update = triggerCallbacks;

//register callback to be called on changes (move/open/focus pane)
PM.onUpdate = function(fn){ 
	_callbacks.push(fn);
}


////////////////////////////////////////////////////////////
// new popup pane
////////////////////////////////////////////////////////////

var $lastPane = null;
var maxZIndex = 1000;


PM.openPane = function(ref, position) {
	var html = PM.renderPane(ref, true);
	if (!html) return;
	
	//hidden field with ref to recreate (or find) this overlay
	if (PM.option_show_popup_refs)
		html = '<input class="refhere" value="'+ref+'" disabled="disabled" />' + html;
	else
		html = '<input class="refhere" value="'+ref+'" type="hidden" style="display:none;" />' + html;
	
	//create dom element
	var $p = $('<div class="overlay popup">'+html+'</div>').css('zIndex', ++maxZIndex);
	
	//phones show popups as bottom sheets. tablets use floating panes like the desktop
	var isMobile = PM.isSheetLayout();

	//explicit position (floating panes only)
	if (!isMobile) {
		if (position) {
			if (position.top < 0) {
			    position.top = 0;
			    position.left += 50;
			}
			$p.css(position);	
		}
		else {
			//concertina if previous overlay has not been moved
			if ($lastPane) $p.css({
				  top: parseInt($lastPane.css('top').replace('px','')) + 20,
				  right: parseInt($lastPane.css('right').replace('px','')) + 20
			});
			$lastPane = $p;
		}
	}
	//append to body
	$('body').append($p);
	
	
	//no text selection cursor
	//$p.find('.overlay-header').css({ cursor: 'default' });
	
	//focus on mouse event
	$p.filter('.popup')
	.mousedown(function(e){
		$p.css('zIndex', ++maxZIndex);
		triggerCallbacks();
		
		if (!isMobile) {
			if (e.ctrlKey) //disable dragging if ctrl key down
				$p.draggable({cancel: '.overlay'});
			else
				$p.draggable({cancel: false});
		}
	})
	.bind('mousemove keydown', function(e){
		if (e.ctrlKey || e.keycode==17)
			$p.css({ cursor: 'text' }); //text selection cursor
		else
			$p.css({ cursor: 'default' }); //arrow
	});

	if (!isMobile) {
		$p.draggable({
			drag: function( ev, dd ){
				if ($p.is($lastPane)) $lastPane = null;
			},
			stop: function() {
				triggerCallbacks();
			}
		});
	}
	
	if (window.isMobileDevice)
	{
		attachTouchMove($p);
		attachResizeGrip($p);
	}

	//close button events
	$p.find('.overlay-pin').show().click(function(e) {
		if ($p.is($lastPane)) $lastPane = null;

		$p.remove();
		triggerCallbacks();
	});
	
	//wire up ref links
	$p.attachRefMouseEvents().attachRefClickEvents();

	triggerCallbacks();
}


// PM.toText = function($pane) {
// 	$pane.draggable({ disabled: true }).css({ opacity: 1 });
// 	$pane.find('img').each(function() {
// 		var $img = $(this);
// 		$img.replaceWith($img.prop('alt'));		
// 	});
// 	$pane.find('.non-content').remove();
// }

////////////////////////////////////////////////////////////
// touch: long press on the header, then drag to move the pane
////////////////////////////////////////////////////////////

var LONG_PRESS_MS = 350;
var LONG_PRESS_TOLERANCE = 10; //px of finger jitter allowed while pressing
var MIN_WIDTH = 200, MIN_HEIGHT = 120;
var EDGE = 60; //px of the pane that must stay reachable at the screen edges

//true while a pane is being moved by touch
PM.isDragging = false;

//phone layout? (must match the media query in mobile.css)
PM.isSheetLayout = function() {
	return !!window.isMobileDevice && !!window.matchMedia
		&& window.matchMedia('(max-width: 768px), (pointer: coarse) and (max-width: 960px) and (max-height: 500px)').matches;
}

function barHeight(id) {
	var el = document.getElementById(id);
	return el ? el.getBoundingClientRect().height : 0;
}

//layout size. (window.innerWidth shrinks on iOS while the page is zoomed in)
function screenWidth() { return document.documentElement.clientWidth; }
function screenHeight() { return document.documentElement.clientHeight; }

//position a pane, keeping its header within reach
PM.movePane = function($p, left, top) {
	var w = $p.outerWidth();
	var minTop = barHeight('mobile-topbar');
	var maxTop = screenHeight() - barHeight('mobile-bottombar') - EDGE;

	left = Math.round(Math.max(EDGE - w, Math.min(left, screenWidth() - EDGE)));
	top = Math.round(Math.max(minTop, Math.min(top, maxTop)));

	//custom properties are for the phone stylesheet, which overrides plain inline positions
	$p[0].style.setProperty('--pane-left', left+'px');
	$p[0].style.setProperty('--pane-top', top+'px');
	$p.css({ left: left, top: top, right: 'auto' }).data('moved', true);
}

//phones: turn a bottom sheet into a small pane that floats over the grid
PM.floatPane = function($p) {
	$p.addClass('mobile-floating');
}

//height is a maximum, as panes are never taller than their content
PM.resizePane = function($p, width, height) {
	width = Math.round(Math.max(MIN_WIDTH, Math.min(width, screenWidth() - 8)));
	height = Math.round(Math.max(MIN_HEIGHT, Math.min(height, screenHeight() - 8)));
	$p[0].style.setProperty('--pane-width', width+'px');
	$p[0].style.setProperty('--pane-height', height+'px');
	$p.data('size', width+'x'+height);
}

//corner grip. pointer events, so that it works by finger, pencil and trackpad
function attachResizeGrip($p) {
	var $grip = $('<div class="pane-resize-bar"><div class="pane-resize-grip" title="resize"></div></div>').appendTo($p).children();
	var grip = $grip[0], from = null;

	//don't let the pane start dragging
	$grip.on('mousedown', function(e){ e.stopPropagation(); e.preventDefault(); });

	grip.addEventListener('pointerdown', function(e) {
		if (from || PM.isDragging) return;
		e.preventDefault();
		var r = $p[0].getBoundingClientRect();
		from = { id: e.pointerId, x: e.clientX, y: e.clientY, w: r.width, h: r.height };
		grip.setPointerCapture(e.pointerId);

		//anchor the top left corner
		if ($p.is($lastPane)) $lastPane = null;
		PM.movePane($p, r.left, r.top);
		$p.addClass('pane-dragging').css('zIndex', ++maxZIndex);
		PM.isDragging = true;
	});
	grip.addEventListener('pointermove', function(e) {
		if (!from || e.pointerId != from.id) return;
		PM.resizePane($p, from.w + e.clientX - from.x, from.h + e.clientY - from.y);
		if (PM.onResizePane) PM.onResizePane($p);
	});
	function end(e) {
		if (!from || e.pointerId != from.id) return;
		from = null;
		PM.isDragging = false;
		$p.removeClass('pane-dragging');
		triggerCallbacks();
	}
	grip.addEventListener('pointerup', end);
	grip.addEventListener('pointercancel', end);
}

function attachTouchMove($p) {
	var pane = $p[0];
	var timer = null, startX, startY, grabX, grabY, dragging = false;

	function cancelPress() {
		window.clearTimeout(timer);
		timer = null;
	}

	function beginDrag(header) {
		timer = null;
		if (!$.contains(document.documentElement, pane)) return;

		//remember where in the header the finger is (the pane may change size below)
		var before = header.getBoundingClientRect();
		var fracX = (startX - before.left) / (before.width || 1);
		var offY = startY - before.top;

		dragging = PM.isDragging = true;
		if ($p.is($lastPane)) $lastPane = null;
		if (PM.isSheetLayout()) PM.floatPane($p);
		$p.addClass('pane-dragging').css('zIndex', ++maxZIndex);

		var rect = pane.getBoundingClientRect(), after = header.getBoundingClientRect();
		grabX = (after.left - rect.left) + fracX * after.width;
		grabY = (after.top - rect.top) + Math.min(offY, after.height);
		PM.movePane($p, startX - grabX, startY - grabY);

		triggerCallbacks();
	}

	function endDrag(e) {
		cancelPress();
		if (!dragging) return;
		dragging = PM.isDragging = false;
		$p.removeClass('pane-dragging');
		if (e.cancelable) e.preventDefault(); //no click at the end of a drag
		triggerCallbacks();
	}

	//native listeners as jquery cannot register non-passive ones (needed to block scrolling)
	pane.addEventListener('touchstart', function(e) {
		cancelPress();
		if (dragging) return;
		var header = $(e.target).closest('.overlay-header')[0];
		if (!header || e.touches.length != 1 || $(e.target).closest('a, input, button').length) return;

		startX = e.touches[0].clientX;
		startY = e.touches[0].clientY;
		timer = window.setTimeout(function(){ beginDrag(header); }, LONG_PRESS_MS);
	}, { passive: true });

	pane.addEventListener('touchmove', function(e) {
		var t = e.touches[0];
		if (dragging) {
			e.preventDefault();
			PM.movePane($p, t.clientX - grabX, t.clientY - grabY);
		}
		else if (timer && Math.max(Math.abs(t.clientX - startX), Math.abs(t.clientY - startY)) > LONG_PRESS_TOLERANCE)
			cancelPress();
	}, { passive: false });

	pane.addEventListener('touchend', endDrag, { passive: false });
	pane.addEventListener('touchcancel', endDrag, { passive: false });

	//no system menu on long press
	$p.on('contextmenu', '.overlay-header', function(e){ e.preventDefault(); });
}

//keep moved panes on screen when the device is rotated
if (window.isMobileDevice) $(window).on('resize', function() {
	if (PM.isDragging) return;
	$('div.overlay.popup:visible').each(function() {
		var $p = $(this);
		if (!$p.data('moved')) return;
		PM.movePane($p, parseInt(this.style.getPropertyValue('--pane-left')), parseInt(this.style.getPropertyValue('--pane-top')));
	});
});


////////////////////////////////////////////////////////////
// concise serialization of open panes: ref1@x@y:ref2@x@y:ref3@x@y
////////////////////////////////////////////////////////////

PM.serializePanes = function() {
	var panes = [], refs = [];
	//get all popups (not fixed/mouseover overlays)
	$('div.overlay').each(function(){ panes.push(this); });
	
	//sort by zindex
	panes.sort(function(a,b){ return parseInt(a.style.zIndex) - parseInt(b.style.zIndex); });
	
	//get refs
	for (var i=0, p; p=panes[i]; i++) {
		var $p = $(p), pos = $p.offset();
		
		var ref = $p.find('input.refhere').val();
		if (ref) {
			var right = $(window).innerWidth() - (pos.left + $p.outerWidth());
			
			ref = encodeURIComponent(ref).replace(/%20/g, '+');
			ref += '@'+Math.round(right) +'@'+Math.round(pos.top);
			//detached from the bottom sheet on a phone
			if ($p.hasClass('mobile-floating')) ref += '@f';
			if ($p.data('size')) ref += '@s'+$p.data('size');
			
			refs.push(ref);
		}
	}
	return refs.join(':');	
}

PM.deSerializePanes = function(serialized) {
	var refs = serialized.split(':');
	for (var i=0, ref; ref=refs[i]; i++) {
		//strip coords
		var res = /(.+?)@(-?\d+)@(-?\d+)/.exec(ref);
		if (!res) continue;
		
		try {
			//open popup
			PM.openPane(decodeURIComponent(res[1].replace('+',' ')), { right: res[2]+'px', top: res[3]+'px' });

			if (!window.isMobileDevice) continue;
			var $p = $('div.overlay.popup').last();
			var floating = /@f(@|$)/.test(ref), size = /@s(\d+)x(\d+)/.exec(ref);
			if (PM.isSheetLayout() && !floating) continue;

			if (floating && PM.isSheetLayout()) PM.floatPane($p);
			if (size) PM.resizePane($p, parseInt(size[1]), parseInt(size[2]));
			if (floating || size)
				PM.movePane($p, screenWidth() - $p.outerWidth() - parseInt(res[2]), parseInt(res[3]));
			triggerCallbacks();
		} catch(e) { console.log(e); }
	}
}


//namespace args
}( window.PaneManager = window.PaneManager || {}, jQuery ));
