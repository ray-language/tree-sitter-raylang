; Highlights for raylang. Later patterns take precedence (nvim convention).

; ── Identifiers (general) ─────────────────────────────────────────────

(identifier) @variable

; CamelCase identifiers are types / enum variants by convention.
((identifier) @type
  (#match? @type "^[A-Z]"))

; SCREAMING_CASE identifiers are constants by convention.
((identifier) @constant
  (#match? @constant "^[A-Z][A-Z0-9_]+$"))

(type_identifier) @type
(primitive_type) @type.builtin

(module_path (identifier) @module)
(import_declaration alias: (identifier) @module)

; ── Declarations ──────────────────────────────────────────────────────

(function_item name: (identifier) @function)
(method_signature name: (identifier) @function.method)
(extern_signature name: (identifier) @function)
(parameter name: (identifier) @variable.parameter)
(self_parameter) @variable.builtin
(type_parameter name: (identifier) @type)
(const_item name: (identifier) @constant)
(field_declaration name: (identifier) @property)
(enum_variant name: (identifier) @constructor)
(annotation
  "@" @attribute
  name: (identifier) @attribute)

; ── Expressions ───────────────────────────────────────────────────────

(call_expression
  function: (identifier) @function.call)
(call_expression
  function: (field_expression
    field: (identifier) @function.method.call))
(field_expression field: (identifier) @property)
(field_expression field: (tuple_index) @number)
(field_initializer name: (identifier) @property)
(struct_literal name: (identifier) @type)
(qualified_type_name module: (identifier) @module)

; ── Patterns ──────────────────────────────────────────────────────────

(wildcard_pattern) @character.special
(field_pattern name: (identifier) @property)
(pattern_path (identifier) @type)

; ── Literals ──────────────────────────────────────────────────────────

(integer_literal) @number
(float_literal) @number.float
(boolean_literal) @boolean
(char_literal) @character
(string_literal) @string
(template_string_literal) @string
(bytes_literal) @string.special
(escape_sequence) @string.escape

(interpolation
  "${" @punctuation.special
  "}" @punctuation.special)

; ── Keywords ──────────────────────────────────────────────────────────

[
  "let"
  "var"
  "const"
] @keyword

"fn" @keyword.function
"return" @keyword.return
["break" "continue"] @keyword.repeat

[
  "if"
  "else"
  "match"
] @keyword.conditional

[
  "while"
  "for"
  "in"
] @keyword.repeat

[
  "struct"
  "enum"
  "trait"
  "impl"
  "dyn"
] @keyword.type

[
  "import"
  "from"
] @keyword.import

[
  "extern"
  "as"
] @keyword.modifier

(visibility_modifier) @keyword.modifier
(blocking_modifier) @keyword.modifier

; el `for` de `impl Trait for Tipo` no es el del bucle
(impl_item "for" @keyword.type)

; ── Operators & punctuation ───────────────────────────────────────────

[
  "+" "-" "*" "/" "%"
  "==" "!=" "<" "<=" ">" ">="
  "&&" "||" "!"
  "&" "|" "^" "~" "<<" ">>"
  "=" "->" "=>" "?" "|>" ".."
] @operator

["(" ")" "[" "]" "{" "}"] @punctuation.bracket
["," ";" ":" "."] @punctuation.delimiter

(comment) @comment
; `///` es documentación (visible en LSP/raydoc).
((comment) @comment.documentation
  (#match? @comment.documentation "^///"))
