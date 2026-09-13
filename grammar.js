/**
 * Tree-sitter grammar for raylang (https://raylang.dev).
 *
 * Mirrors the normative EBNF in the language SPEC (SPEC.md §1–§6):
 * statically typed, expression-oriented, brace syntax. Conditions and the
 * match scrutinee are parenthesized by design; the only unparenthesized
 * expression-before-block positions are `for … in <expr> {` and
 * `if let P = <expr> {`, where `{` opens the body (never a struct literal).
 */

const PREC = {
  PIPELINE: 1, // |>
  OR: 2, // ||
  AND: 3, // &&
  BIT_OR: 4, // |
  BIT_XOR: 5, // ^
  BIT_AND: 6, // &
  EQUALITY: 7, // == !=
  COMPARE: 8, // < <= > >=
  SHIFT: 9, // << >>
  ADD: 10, // + -
  MULTIPLY: 11, // * / %
  CAST: 12, // as
  UNARY: 13, // - ! ~
  POSTFIX: 14, // call, field, index, ?
};

function commaSep(rule) {
  return optional(commaSep1(rule));
}

function commaSep1(rule) {
  return seq(rule, repeat(seq(',', rule)), optional(','));
}

module.exports = grammar({
  name: 'raylang',

  word: $ => $.identifier,

  extras: $ => [/\s/, $.comment],

  supertypes: $ => [$._expression, $._type, $._pattern, $._statement],

  conflicts: $ => [
    // `Foo {` ante un bloque: literal de struct vs fin de expresión + cuerpo
    // (for/if-let). La prec dinámica negativa del literal deja ganar al cuerpo.
    [$._path, $._expression],
    // `ident . ident` en expresión: nombre calificado (struct literal / tipo)
    // vs acceso a campo — GLR decide por lo que sigue.
    [$.qualified_type_name, $._expression],
    // if/match/bloque en posición de sentencia (sin ';') vs como expresión.
    [$._expression_with_block, $._expression],
    // `x as M.T` (tipo calificado) vs `.` de acceso a campo tras el cast.
    [$.qualified_type_name, $._type_identifier],
  ],

  rules: {
    source_file: $ => repeat($._item),

    // ── Ítems ────────────────────────────────────────────────────────────

    _item: $ =>
      choice(
        $.import_declaration,
        $.from_import_declaration,
        $._top_level_declaration,
      ),

    _top_level_declaration: $ =>
      seq(
        repeat($.annotation),
        optional($.visibility_modifier),
        choice(
          $.function_item,
          $.struct_item,
          $.enum_item,
          $.trait_item,
          $.impl_item,
          $.const_item,
          $.extern_block,
        ),
      ),

    visibility_modifier: _ => 'pub',

    annotation: $ =>
      seq(
        '@',
        field('name', $.identifier),
        optional(seq('(', commaSep1($.identifier), ')')),
      ),

    import_declaration: $ =>
      seq(
        'import',
        field('path', $.module_path),
        optional(seq('as', field('alias', $.identifier))),
        ';',
      ),

    from_import_declaration: $ =>
      seq(
        optional($.visibility_modifier),
        'from',
        field('path', $.module_path),
        'import',
        commaSep1($.import_name),
        ';',
      ),

    import_name: $ =>
      seq(
        field('name', $.identifier),
        optional(seq('as', field('alias', $.identifier))),
      ),

    module_path: $ => seq($.identifier, repeat(seq('/', $.identifier))),

    // ── Declaraciones ────────────────────────────────────────────────────

    function_item: $ =>
      seq(
        'fn',
        field('name', $.identifier),
        optional(field('type_parameters', $.type_parameters)),
        field('parameters', $.parameters),
        optional(seq('->', field('return_type', $._type))),
        field('body', $.block),
      ),

    type_parameters: $ => seq('<', commaSep1($.type_parameter), '>'),

    type_parameter: $ =>
      seq(
        field('name', $.identifier),
        optional(seq(':', field('bounds', $.trait_bounds))),
      ),

    trait_bounds: $ =>
      seq($._type_identifier, repeat(seq('+', $._type_identifier))),

    parameters: $ => seq('(', commaSep($.parameter), ')'),

    parameter: $ =>
      choice(
        $.self_parameter,
        seq(field('name', $.identifier), ':', field('type', $._type)),
      ),

    self_parameter: _ => 'self',

    struct_item: $ =>
      seq(
        'struct',
        field('name', $._type_identifier),
        optional(field('type_parameters', $.type_parameters)),
        field('body', $.field_declaration_list),
      ),

    field_declaration_list: $ => seq('{', commaSep($.field_declaration), '}'),

    field_declaration: $ =>
      seq(field('name', $.identifier), ':', field('type', $._type)),

    enum_item: $ =>
      seq(
        'enum',
        field('name', $._type_identifier),
        optional(field('type_parameters', $.type_parameters)),
        field('body', $.enum_variant_list),
      ),

    enum_variant_list: $ => seq('{', commaSep($.enum_variant), '}'),

    enum_variant: $ =>
      seq(
        field('name', $.identifier),
        optional(seq('(', commaSep1($._type), ')')),
      ),

    trait_item: $ =>
      seq(
        'trait',
        field('name', $._type_identifier),
        optional(field('type_parameters', $.type_parameters)),
        field('body', $.trait_body),
      ),

    trait_body: $ => seq('{', repeat($.method_signature), '}'),

    method_signature: $ =>
      seq(
        'fn',
        field('name', $.identifier),
        optional(field('type_parameters', $.type_parameters)),
        field('parameters', $.parameters),
        optional(seq('->', field('return_type', $._type))),
        choice(';', field('body', $.block)),
      ),

    impl_item: $ =>
      seq(
        'impl',
        optional(field('type_parameters', $.type_parameters)),
        field('trait', seq($._type_identifier, optional($.type_arguments))),
        'for',
        field('type', $._type),
        field('body', $.impl_body),
      ),

    impl_body: $ => seq('{', repeat($.method_signature), '}'),

    const_item: $ =>
      seq(
        'const',
        field('name', $.identifier),
        ':',
        field('type', $._type),
        '=',
        field('value', $._expression),
        ';',
      ),

    extern_block: $ =>
      seq(
        'extern',
        field('library', $.string_literal),
        optional($.blocking_modifier),
        field('body', $.extern_body),
      ),

    blocking_modifier: _ => 'blocking',

    extern_body: $ => seq('{', repeat($.extern_signature), '}'),

    extern_signature: $ =>
      seq(
        'fn',
        field('name', $.identifier),
        field('parameters', $.parameters),
        optional(seq('->', field('return_type', $._type))),
        ';',
      ),

    // ── Tipos ────────────────────────────────────────────────────────────

    _type: $ =>
      choice(
        $.primitive_type,
        $.array_type,
        $.tuple_type,
        $.function_type,
        $.dyn_type,
        $.generic_type,
        $.qualified_type,
        $._type_identifier,
      ),

    primitive_type: _ =>
      choice(
        'int',
        'float',
        'bool',
        'string',
        'char',
        'bytes',
        'ptr',
        'u8',
        'u32',
        'u64',
      ),

    array_type: $ => seq('[', $._type, ']'),

    tuple_type: $ => seq('(', $._type, ',', commaSep1($._type), ')'),

    function_type: $ =>
      seq(
        'fn',
        '(',
        commaSep($._type),
        ')',
        optional(seq('->', field('return_type', $._type))),
      ),

    dyn_type: $ =>
      prec.right(
        seq('dyn', $._type_identifier, repeat(seq('+', $._type_identifier))),
      ),

    generic_type: $ =>
      prec(
        2,
        seq(
          field('type', choice($._type_identifier, $.qualified_type_name)),
          field('type_arguments', $.type_arguments),
        ),
      ),

    type_arguments: $ => seq('<', commaSep1($._type), '>'),

    qualified_type: $ => prec(1, $.qualified_type_name),

    qualified_type_name: $ =>
      prec.dynamic(
        1,
        seq(
        field('module', $.identifier),
        '.',
        field('name', $._type_identifier),
        ),
      ),

    _type_identifier: $ => alias($.identifier, $.type_identifier),

    // ── Sentencias ───────────────────────────────────────────────────────

    block: $ => seq('{', repeat($._statement), optional($._expression), '}'),

    _statement: $ =>
      choice(
        $.let_statement,
        $.var_statement,
        $.assignment_statement,
        $.return_statement,
        $.break_statement,
        $.continue_statement,
        $.while_statement,
        $.for_statement,
        $.expression_statement,
      ),

    let_statement: $ =>
      seq(
        'let',
        field('pattern', choice($.identifier, $.tuple_pattern)),
        optional(seq(':', field('type', $._type))),
        '=',
        field('value', $._expression),
        ';',
      ),

    tuple_pattern: $ => seq('(', commaSep1($.identifier), ')'),

    var_statement: $ =>
      seq(
        'var',
        field('name', $.identifier),
        optional(seq(':', field('type', $._type))),
        '=',
        field('value', $._expression),
        ';',
      ),

    assignment_statement: $ =>
      seq(
        field('left', $._expression),
        '=',
        field('right', $._expression),
        ';',
      ),

    return_statement: $ => seq('return', optional($._expression), ';'),
    // M191: `break;` / `continue;` dentro de bucles.
    break_statement: _ => seq('break', ';'),
    continue_statement: _ => seq('continue', ';'),

    while_statement: $ =>
      seq(
        'while',
        '(',
        field('condition', $._expression),
        ')',
        field('body', $.block),
      ),

    for_statement: $ =>
      seq(
        'for',
        field('pattern', choice($.identifier, $.tuple_pattern)),
        'in',
        field('iterable', choice($._expression, $.range)),
        field('body', $.block),
      ),

    range: $ =>
      seq(field('start', $._expression), '..', field('end', $._expression)),

    expression_statement: $ =>
      choice(seq($._expression, ';'), prec(1, $._expression_with_block)),

    _expression_with_block: $ =>
      choice($.if_expression, $.match_expression, $.block),

    // ── Expresiones ──────────────────────────────────────────────────────

    _expression: $ =>
      choice(
        $.pipeline_expression,
        $.binary_expression,
        $.cast_expression,
        $.unary_expression,
        $.call_expression,
        $.field_expression,
        $.index_expression,
        $.try_expression,
        $.parenthesized_expression,
        $.tuple_expression,
        $.array_expression,
        $.map_expression,
        $.struct_literal,
        $.anonymous_function,
        $.if_expression,
        $.match_expression,
        $.block,
        $.identifier,
        $._literal,
      ),

    pipeline_expression: $ =>
      prec.left(
        PREC.PIPELINE,
        seq(
          field('left', $._expression),
          '|>',
          field('right', $._expression),
        ),
      ),

    binary_expression: $ => {
      const table = [
        [PREC.OR, '||'],
        [PREC.AND, '&&'],
        [PREC.BIT_OR, '|'],
        [PREC.BIT_XOR, '^'],
        [PREC.BIT_AND, '&'],
        [PREC.EQUALITY, choice('==', '!=')],
        [PREC.COMPARE, choice('<', '<=', '>', '>=')],
        [PREC.SHIFT, choice('<<', '>>')],
        [PREC.ADD, choice('+', '-')],
        [PREC.MULTIPLY, choice('*', '/', '%')],
      ];
      return choice(
        ...table.map(([precedence, operator]) =>
          prec.left(
            precedence,
            seq(
              field('left', $._expression),
              field('operator', operator),
              field('right', $._expression),
            ),
          ),
        ),
      );
    },

    cast_expression: $ =>
      prec.left(
        PREC.CAST,
        seq(field('value', $._expression), 'as', field('type', $._type)),
      ),

    unary_expression: $ =>
      prec(
        PREC.UNARY,
        seq(
          field('operator', choice('-', '!', '~')),
          field('operand', $._expression),
        ),
      ),

    call_expression: $ =>
      prec(
        PREC.POSTFIX,
        seq(field('function', $._expression), field('arguments', $.arguments)),
      ),

    arguments: $ => seq('(', commaSep($._expression), ')'),

    field_expression: $ =>
      prec(
        PREC.POSTFIX,
        seq(
          field('value', $._expression),
          '.',
          field('field', choice($.identifier, $.tuple_index)),
        ),
      ),

    tuple_index: _ => /[0-9]+/,

    index_expression: $ =>
      prec(
        PREC.POSTFIX,
        seq(
          field('value', $._expression),
          '[',
          field('index', $._expression),
          ']',
        ),
      ),

    try_expression: $ =>
      prec(PREC.POSTFIX, seq(field('value', $._expression), '?')),

    parenthesized_expression: $ => seq('(', $._expression, ')'),

    tuple_expression: $ =>
      seq('(', $._expression, ',', commaSep1($._expression), ')'),

    array_expression: $ => seq('[', commaSep($._expression), ']'),

    // Literal de Map estilo Swift (M48.2): `[clave: valor, …]` y `[:]` vacío.
    map_expression: $ =>
      choice(seq('[', ':', ']'), seq('[', commaSep1($.map_entry), ']')),

    map_entry: $ =>
      seq(field('key', $._expression), ':', field('value', $._expression)),

    struct_literal: $ =>
      prec.dynamic(
        -1,
        seq(
          field('name', $._path),
          field('body', $.field_initializer_list),
        ),
      ),

    _path: $ => choice($.identifier, $.qualified_type_name),

    field_initializer_list: $ => seq('{', commaSep($.field_initializer), '}'),

    field_initializer: $ =>
      seq(field('name', $.identifier), ':', field('value', $._expression)),

    anonymous_function: $ =>
      seq(
        'fn',
        field('parameters', $.parameters),
        optional(seq('->', field('return_type', $._type))),
        field('body', $.block),
      ),

    if_expression: $ =>
      seq(
        'if',
        field('condition', choice($.parenthesized_condition, $.let_condition)),
        field('consequence', $.block),
        optional(seq('else', field('alternative', choice($.block, $.if_expression)))),
      ),

    parenthesized_condition: $ => seq('(', $._expression, ')'),

    let_condition: $ =>
      seq('let', field('pattern', $._pattern), '=', field('value', $._expression)),

    match_expression: $ =>
      seq(
        'match',
        '(',
        field('value', $._expression),
        ')',
        field('body', $.match_body),
      ),

    match_body: $ => seq('{', repeat(seq($.match_arm, optional(','))), '}'),

    match_arm: $ =>
      seq(
        field('pattern', $._pattern),
        optional(field('guard', $.match_guard)),
        '=>',
        field('value', choice($._expression)),
      ),

    match_guard: $ => seq('if', field('condition', $._expression)),

    // ── Patrones ─────────────────────────────────────────────────────────

    _pattern: $ =>
      choice(
        $.wildcard_pattern,
        $.enum_pattern,
        $.struct_pattern,
        $.identifier,
      ),

    wildcard_pattern: _ => '_',

    enum_pattern: $ =>
      seq(
        field('variant', $.pattern_path),
        optional(seq('(', commaSep1($._pattern), ')')),
      ),

    struct_pattern: $ =>
      seq(
        field('name', $._path),
        '{',
        commaSep($.field_pattern),
        '}',
      ),

    field_pattern: $ =>
      seq(
        field('name', $.identifier),
        optional(seq(':', field('pattern', $._pattern))),
      ),

    pattern_path: $ => seq($.identifier, repeat1(seq('.', $.identifier))),

    // ── Léxico ───────────────────────────────────────────────────────────

    _literal: $ =>
      choice(
        $.integer_literal,
        $.float_literal,
        $.boolean_literal,
        $.string_literal,
        $.template_string_literal,
        $.char_literal,
        $.bytes_literal,
      ),

    // Sufijo opcional de ancho (M192): 255u8, 7u64, 0xFFu32.
    integer_literal: _ =>
      token(
        seq(
          choice(
            /0[xX][0-9a-fA-F]+/,
            /0[oO][0-7]+/,
            /0[bB][01]+/,
            /[0-9]+/,
          ),
          optional(choice('u8', 'u32', 'u64')),
        ),
      ),

    float_literal: _ =>
      token(
        choice(
          /[0-9]+\.[0-9]+([eE][+-]?[0-9]+)?/,
          /[0-9]+[eE][+-]?[0-9]+/,
        ),
      ),

    boolean_literal: _ => choice('true', 'false'),

    string_literal: $ =>
      seq(
        '"',
        repeat(choice($.string_content, $.escape_sequence, $.interpolation)),
        token.immediate('"'),
      ),

    string_content: _ => token.immediate(prec(1, /[^"\\$\n]+|\$/)),

    template_string_literal: $ =>
      seq(
        '`',
        repeat(
          choice($.template_content, $.escape_sequence, $.interpolation),
        ),
        token.immediate('`'),
      ),

    template_content: _ => token.immediate(prec(1, /[^`\\$]+|\$/)),

    // prec 2 > contenido: `${` gana al `$` literal; `"$5"` sigue siendo texto.
    interpolation: $ =>
      seq(token.immediate(prec(2, '${')), $._expression, '}'),

    escape_sequence: _ =>
      token.immediate(
        /\\(x[0-9a-fA-F]{2}|u\{[0-9a-fA-F]{1,6}\}|[^xu])/,
      ),

    char_literal: _ =>
      token(
        /'([^'\\]|\\(x[0-9a-fA-F]{2}|u\{[0-9a-fA-F]{1,6}\}|[^xu]))'/,
      ),

    bytes_literal: _ => token(/b"([^"\\]|\\(x[0-9a-fA-F]{2}|[^x]))*"/),

    identifier: _ => /[A-Za-z_][A-Za-z0-9_]*/,

    comment: _ => token(seq('//', /.*/)),
  },
});
