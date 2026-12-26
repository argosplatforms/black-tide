// First module of all: small changes to the engine's slow spots that every other file gains from.
/* the built-in Math.hypot takes a list, scales it and makes garbage each time; this game asks it thousands of times a frame for two or three plain numbers */
{const slow=Math.hypot;Math.hypot=function hypot(a,b,c,d){return d!==undefined?slow.apply(Math,arguments):c!==undefined?Math.sqrt(a*a+b*b+c*c):b!==undefined?Math.sqrt(a*a+b*b):a===undefined?0:Math.abs(a)}}
